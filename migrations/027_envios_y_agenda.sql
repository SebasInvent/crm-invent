-- 027_envios_y_agenda.sql — Envío de correos aprobados, lectura de respuestas y agenda para clientes.
--
-- Crea tablas y funciones nuevas y cierra la política de `meetings` (abajo). No borra datos. Idempotente.
-- Todo queda cerrado a los usuarios (RLS sin políticas): solo entra el servidor con service_role.
-- El envío nace APAGADO. El reloj que lo mueve va aparte, en 028.

CREATE TABLE IF NOT EXISTS envios_ajustes (
  org_id         uuid PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  encendido      boolean NOT NULL DEFAULT false,
  cambiado_por   uuid,
  cambiado_en    timestamptz,
  motivo         text,
  ultimo_turno   timestamptz,
  ultima_lectura timestamptz,
  ultimo_error   text,
  zoho_correo    text,
  zoho_cuenta    text,
  zoho_refresh   text,           -- cifrado por el servidor, nunca en claro
  zoho_estado    text,           -- anti-falsificación mientras se conecta
  zoho_estado_en timestamptz,
  agenda         jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS envios_mensajes (
  org_id          uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id              text NOT NULL,
  empresa         text NOT NULL,
  correo          text NOT NULL,
  copia           text,
  pais            text NOT NULL,
  asunto          text NOT NULL,
  cuerpo          text NOT NULL,
  texto           text NOT NULL,   -- exactamente lo que sale: cuerpo, firma, aviso y dirección
  con_direccion   boolean NOT NULL DEFAULT false,
  huella          text NOT NULL,
  orden           int,
  no_antes        date,
  a_mano          boolean NOT NULL DEFAULT false,
  pausa           text,
  estado          text NOT NULL DEFAULT 'pendiente'
                  CHECK (estado IN ('pendiente','enviando','enviado','respondio','rebote','baja','revisar','fallo')),
  aprobado_huella text,
  aprobado_por    uuid,
  aprobado_en     timestamptz,
  registro_fecha  date,
  registro        text CHECK (registro IN ('libre','excluido')),
  enlace          text NOT NULL UNIQUE DEFAULT substr(replace(gen_random_uuid()::text,'-',''),1,16),
  reclamado_en    timestamptz,
  enviado_en      timestamptz,
  detalle         text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, id)
);
CREATE INDEX IF NOT EXISTS envios_mensajes_estado_idx ON envios_mensajes(org_id, estado);

-- Quien pidió no recibir más no vuelve a recibir, aunque aparezca en otra lista.
CREATE TABLE IF NOT EXISTS envios_bajas (
  org_id     uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  correo     text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, correo)
);

CREATE TABLE IF NOT EXISTS envios_respuestas (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  mensaje_id  text NOT NULL,
  zoho_id     text NOT NULL,
  de          text NOT NULL,
  asunto      text,
  texto       text,
  tipo        text NOT NULL CHECK (tipo IN ('respuesta','baja','ausencia','rebote')),
  recibido_en timestamptz NOT NULL,
  atendida_en timestamptz,
  contestado  text,
  UNIQUE (org_id, zoho_id),
  FOREIGN KEY (org_id, mensaje_id) REFERENCES envios_mensajes(org_id, id) ON DELETE CASCADE
);

-- Un turno es un pase de un solo uso que el reloj de la base le da al servidor. Así no hay clave que guardar.
CREATE TABLE IF NOT EXISTS envios_turnos (
  pase   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creado timestamptz NOT NULL DEFAULT now(),
  usado  timestamptz
);

CREATE TABLE IF NOT EXISTS citas (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  meeting_id  uuid REFERENCES meetings(id) ON DELETE SET NULL,
  mensaje_id  text,
  clave       text NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text,'-',''),
  inicio      timestamptz NOT NULL,
  fin         timestamptz NOT NULL CHECK (fin > inicio),
  nombre      text NOT NULL,
  correo      text NOT NULL,
  empresa     text,
  tema        text,
  zona        text,
  idioma      text NOT NULL DEFAULT 'es',
  cancelada_en timestamptz,
  origen      text,             -- huella de quien reservó, para frenar abusos; no es la dirección
  avisada     boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS citas_inicio_idx ON citas(org_id, inicio);

ALTER TABLE envios_ajustes    ENABLE ROW LEVEL SECURITY;
ALTER TABLE envios_mensajes   ENABLE ROW LEVEL SECURITY;
ALTER TABLE envios_bajas      ENABLE ROW LEVEL SECURITY;
ALTER TABLE envios_respuestas ENABLE ROW LEVEL SECURITY;
ALTER TABLE envios_turnos     ENABLE ROW LEVEL SECURITY;
ALTER TABLE citas             ENABLE ROW LEVEL SECURITY;

-- El calendario empieza a guardar datos de clientes. La política de 015 dejaba leer y cambiar todo a cualquier
-- sesión; ahora cada quien ve solo lo de su espacio. Control no lo nota: siempre entra con service_role.
DROP POLICY IF EXISTS meetings_authenticated_all ON meetings;
DROP POLICY IF EXISTS meetings_por_espacio ON meetings;
CREATE POLICY meetings_por_espacio ON meetings FOR ALL TO authenticated
  USING (org_id IN (SELECT user_org_ids())) WITH CHECK (org_id IN (SELECT user_org_ids()));

-- ─── Envíos ────────────────────────────────────────────────────────────

-- Trae la lista desde el equipo de Invent. No aprueba nada y nunca devuelve a «pendiente» algo que ya salió.
CREATE OR REPLACE FUNCTION envios_importar(p_org uuid, p_mensajes jsonb) RETURNS int
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE m jsonb; n int := 0;
BEGIN
  INSERT INTO envios_ajustes(org_id) VALUES (p_org) ON CONFLICT DO NOTHING;
  FOR m IN SELECT * FROM jsonb_array_elements(p_mensajes) LOOP
    INSERT INTO envios_mensajes AS e (org_id,id,empresa,correo,copia,pais,asunto,cuerpo,texto,con_direccion,huella,orden,no_antes,a_mano,pausa,estado,registro_fecha,registro)
    VALUES (p_org, m->>'id', m->>'empresa', lower(m->>'correo'), lower(m->>'copia'), m->>'pais', m->>'asunto', m->>'cuerpo', m->>'texto',
      (m->>'con_direccion')::boolean, m->>'huella', (m->>'orden')::int, (m->>'no_antes')::date, (m->>'a_mano')::boolean, m->>'pausa',
      m->>'estado', (m->>'registro_fecha')::date, m->>'registro')
    ON CONFLICT (org_id,id) DO UPDATE SET
      empresa=excluded.empresa, correo=excluded.correo, copia=excluded.copia, pais=excluded.pais, asunto=excluded.asunto, cuerpo=excluded.cuerpo,
      texto=excluded.texto, con_direccion=excluded.con_direccion, huella=excluded.huella, orden=excluded.orden, no_antes=excluded.no_antes,
      a_mano=excluded.a_mano, pausa=coalesce(excluded.pausa, e.pausa), estado=excluded.estado, updated_at=now(),
      registro_fecha=CASE WHEN excluded.registro_fecha > coalesce(e.registro_fecha,'2000-01-01') OR (excluded.registro = 'excluido' AND excluded.registro_fecha = e.registro_fecha) THEN excluded.registro_fecha ELSE e.registro_fecha END,
      registro=CASE WHEN excluded.registro_fecha > coalesce(e.registro_fecha,'2000-01-01') OR (excluded.registro = 'excluido' AND excluded.registro_fecha = e.registro_fecha) THEN excluded.registro ELSE e.registro END,
      -- Si lo enviaste a mano, cuenta para el tope de ese día.
      enviado_en=CASE WHEN excluded.estado <> 'pendiente' THEN now() END, detalle=CASE WHEN excluded.estado <> 'pendiente' THEN 'Enviado a mano' END
    WHERE e.estado = 'pendiente';
    IF m->>'estado' = 'baja' THEN INSERT INTO envios_bajas(org_id, correo) VALUES (p_org, lower(m->>'correo')) ON CONFLICT DO NOTHING; END IF;
    n := n + 1;
  END LOOP;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION envios_panel(p_org uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_object(
    'ajustes', (SELECT to_jsonb(a) FROM envios_ajustes a WHERE a.org_id = p_org),
    'mensajes', coalesce((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.orden NULLS LAST, m.id) FROM envios_mensajes m WHERE m.org_id = p_org), '[]'),
    'bajas', coalesce((SELECT jsonb_agg(b.correo) FROM envios_bajas b WHERE b.org_id = p_org), '[]'),
    'respuestas', coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.recibido_en DESC) FROM envios_respuestas r WHERE r.org_id = p_org), '[]'),
    'sin_aviso', coalesce((SELECT jsonb_agg(jsonb_build_object('clave', c.clave, 'nombre', c.nombre, 'correo', c.correo, 'inicio', c.inicio, 'cancelada', c.cancelada_en IS NOT NULL) ORDER BY c.inicio)
      FROM citas c WHERE c.org_id = p_org AND NOT c.avisada AND c.inicio > now()), '[]'));
$$;

-- Aprueba solo si el texto sigue siendo el que se vio en pantalla.
CREATE OR REPLACE FUNCTION envios_aprobar(p_org uuid, p_usuario uuid, p_lista jsonb) RETURNS int
LANGUAGE sql SET search_path = public AS $$
  WITH u AS (
    UPDATE envios_mensajes m SET aprobado_huella = m.huella, aprobado_por = p_usuario, aprobado_en = now(), pausa = NULL, updated_at = now()
    FROM jsonb_array_elements(p_lista) x
    WHERE m.org_id = p_org AND m.id = x->>'id' AND m.huella = x->>'huella' AND m.estado = 'pendiente' RETURNING 1)
  SELECT count(*)::int FROM u;
$$;

-- Aparta el turno de UN mensaje. Con el candado, dos procesos a la vez no pueden sacar el mismo ni pasarse del tope.
CREATE OR REPLACE FUNCTION envios_reclamar(p_org uuid, p_id text, p_huella text, p_tope int, p_minutos int, p_ahora timestamptz) RETURNS text
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE m envios_mensajes; hoy date := (p_ahora AT TIME ZONE 'America/Bogota')::date;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('envios'), hashtext(p_org::text));
  IF NOT coalesce((SELECT encendido FROM envios_ajustes WHERE org_id = p_org), false) THEN RETURN 'apagado'; END IF;
  SELECT * INTO m FROM envios_mensajes WHERE org_id = p_org AND id = p_id FOR UPDATE;
  IF m.id IS NULL OR m.estado <> 'pendiente' THEN RETURN 'ya no está pendiente'; END IF;
  IF m.huella <> p_huella OR m.aprobado_huella IS DISTINCT FROM m.huella THEN RETURN 'sin aprobación de este texto'; END IF;
  IF m.pausa IS NOT NULL OR m.a_mano THEN RETURN 'en pausa'; END IF;
  IF EXISTS (SELECT 1 FROM envios_bajas b WHERE b.org_id = p_org AND b.correo IN (m.correo, m.copia)) THEN RETURN 'pidió no recibir más'; END IF;
  IF EXISTS (SELECT 1 FROM envios_mensajes o WHERE o.org_id = p_org AND o.id <> m.id AND o.correo = m.correo AND o.estado <> 'pendiente') THEN RETURN 'a ese correo ya se le escribió'; END IF;
  IF EXISTS (SELECT 1 FROM envios_mensajes o WHERE o.org_id = p_org AND o.estado IN ('enviando','revisar')) THEN RETURN 'hay un envío sin confirmar'; END IF;
  IF (SELECT count(*) FROM envios_mensajes o WHERE o.org_id = p_org AND (o.enviado_en AT TIME ZONE 'America/Bogota')::date = hoy) >= p_tope THEN RETURN 'tope del día'; END IF;
  IF EXISTS (SELECT 1 FROM envios_mensajes o WHERE o.org_id = p_org AND o.enviado_en > p_ahora - make_interval(mins => p_minutos)) THEN RETURN 'muy seguido'; END IF;
  UPDATE envios_mensajes SET estado = 'enviando', reclamado_en = p_ahora, updated_at = now() WHERE org_id = p_org AND id = p_id;
  RETURN 'ok';
END $$;

CREATE OR REPLACE FUNCTION envios_cerrar(p_org uuid, p_id text, p_estado text, p_detalle text, p_ahora timestamptz) RETURNS void
LANGUAGE sql SET search_path = public AS $$
  UPDATE envios_mensajes SET estado = p_estado, detalle = p_detalle, updated_at = now(),
    enviado_en = CASE WHEN p_estado = 'enviado' THEN p_ahora ELSE enviado_en END
  WHERE org_id = p_org AND id = p_id AND estado IN ('enviando','revisar','fallo') AND p_estado IN ('enviado','pendiente','revisar','fallo');
$$;

-- Guarda una respuesta una sola vez y actualiza a la empresa. Dos rebotes en los últimos diez envíos apagan todo.
CREATE OR REPLACE FUNCTION envios_guardar_respuesta(p_org uuid, p_r jsonb) RETURNS boolean
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_id uuid; v_tipo text := p_r->>'tipo'; v_correo text;
BEGIN
  INSERT INTO envios_respuestas(org_id,mensaje_id,zoho_id,de,asunto,texto,tipo,recibido_en,atendida_en)
  VALUES (p_org, p_r->>'mensaje_id', p_r->>'zoho_id', p_r->>'de', p_r->>'asunto', p_r->>'texto', v_tipo, (p_r->>'recibido_en')::timestamptz,
    CASE WHEN v_tipo = 'respuesta' THEN NULL ELSE now() END)
  ON CONFLICT (org_id, zoho_id) DO NOTHING RETURNING id INTO v_id;
  IF v_id IS NULL THEN RETURN false; END IF;
  IF v_tipo <> 'ausencia' THEN
    UPDATE envios_mensajes SET estado = CASE v_tipo WHEN 'respuesta' THEN 'respondio' ELSE v_tipo END, updated_at = now()
    WHERE org_id = p_org AND id = p_r->>'mensaje_id' AND (estado <> 'baja') RETURNING correo INTO v_correo;
  END IF;
  IF v_tipo = 'baja' THEN
    INSERT INTO envios_bajas(org_id, correo) SELECT p_org, c FROM unnest(ARRAY[v_correo, lower(p_r->>'de')]) c WHERE c IS NOT NULL ON CONFLICT DO NOTHING;
  END IF;
  IF v_tipo = 'rebote' AND (SELECT count(*) FROM (SELECT estado FROM envios_mensajes WHERE org_id = p_org AND enviado_en IS NOT NULL ORDER BY enviado_en DESC LIMIT 10) u WHERE u.estado = 'rebote') >= 2 THEN
    UPDATE envios_ajustes SET encendido = false, cambiado_por = NULL, cambiado_en = now(), motivo = 'Se apagó solo: rebotaron dos correos de los últimos diez.' WHERE org_id = p_org AND encendido;
  END IF;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION envios_dar_baja(p_org uuid, p_mensaje text) RETURNS void
LANGUAGE sql SET search_path = public AS $$
  INSERT INTO envios_bajas(org_id, correo) SELECT p_org, correo FROM envios_mensajes WHERE org_id = p_org AND id = p_mensaje
    UNION SELECT p_org, lower(de) FROM envios_respuestas WHERE org_id = p_org AND mensaje_id = p_mensaje AND tipo <> 'rebote' ON CONFLICT DO NOTHING;
  UPDATE envios_mensajes SET estado = 'baja', updated_at = now() WHERE org_id = p_org AND id = p_mensaje;
  UPDATE envios_respuestas SET atendida_en = coalesce(atendida_en, now()) WHERE org_id = p_org AND mensaje_id = p_mensaje;
$$;

CREATE OR REPLACE FUNCTION envios_usar_turno(p_pase uuid) RETURNS boolean
LANGUAGE sql SET search_path = public AS $$
  WITH u AS (UPDATE envios_turnos SET usado = now() WHERE pase = p_pase AND usado IS NULL AND creado > now() - interval '5 minutes' RETURNING 1)
  SELECT EXISTS (SELECT 1 FROM u);
$$;

-- ─── Agenda ────────────────────────────────────────────────────────────

-- Horas ocupadas, sin decir con quién. Una reunión creada a mano en el calendario ocupa una hora.
CREATE OR REPLACE FUNCTION agenda_ocupado(p_org uuid, p_desde timestamptz, p_hasta timestamptz) RETURNS TABLE(inicio timestamptz, fin timestamptz)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT m.scheduled_at, CASE WHEN c.id IS NOT NULL AND c.inicio = m.scheduled_at THEN c.fin ELSE m.scheduled_at + interval '1 hour' END
  FROM meetings m LEFT JOIN citas c ON c.meeting_id = m.id
  WHERE m.org_id = p_org AND m.status = 'scheduled' AND m.scheduled_at < p_hasta AND m.scheduled_at > p_desde - interval '4 hours';
$$;

CREATE OR REPLACE FUNCTION agenda_reservar(p_org uuid, p_c jsonb, p_margen int) RETURNS jsonb
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_ini timestamptz := (p_c->>'inicio')::timestamptz; v_fin timestamptz := (p_c->>'fin')::timestamptz; v_m uuid; v_c citas; v_msj envios_mensajes; g interval := make_interval(mins => p_margen);
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('agenda'), hashtext(p_org::text));
  IF EXISTS (SELECT 1 FROM agenda_ocupado(p_org, v_ini - g, v_fin + g) o WHERE o.inicio < v_fin + g AND o.fin > v_ini - g) THEN RETURN jsonb_build_object('error','ocupada'); END IF;
  IF (SELECT count(*) FROM citas c JOIN meetings m ON m.id = c.meeting_id WHERE c.org_id = p_org AND c.correo = lower(p_c->>'correo') AND m.status = 'scheduled' AND c.inicio > now()) >= 2
     OR (SELECT count(*) FROM citas WHERE org_id = p_org AND correo = lower(p_c->>'correo') AND created_at > now() - interval '1 day') >= 3 THEN RETURN jsonb_build_object('error','limite'); END IF;
  -- Las canceladas también cuentan: reservar y cancelar en bucle no sirve para llenarle el correo a nadie.
  IF nullif(p_c->>'origen','') IS NOT NULL AND (SELECT count(*) FROM citas WHERE org_id = p_org AND origen = p_c->>'origen' AND created_at > now() - interval '1 day') >= 4 THEN RETURN jsonb_build_object('error','muchas'); END IF;
  IF (SELECT count(*) FROM citas WHERE org_id = p_org AND created_at > now() - interval '1 day') >= 40 THEN RETURN jsonb_build_object('error','llena'); END IF;
  SELECT * INTO v_msj FROM envios_mensajes WHERE org_id = p_org AND enlace = p_c->>'enlace';
  INSERT INTO meetings(org_id, title, description, scheduled_at, meeting_link, status)
  VALUES (p_org, 'Reunión con ' || (p_c->>'nombre') || coalesce(' · ' || nullif(p_c->>'empresa',''), ''),
    concat_ws(E'\n', p_c->>'correo', nullif(p_c->>'tema','')), v_ini, nullif(p_c->>'sala',''), 'scheduled') RETURNING id INTO v_m;
  INSERT INTO citas(org_id, meeting_id, mensaje_id, inicio, fin, nombre, correo, empresa, tema, zona, idioma, origen)
  VALUES (p_org, v_m, v_msj.id, v_ini, v_fin, p_c->>'nombre', lower(p_c->>'correo'), nullif(p_c->>'empresa',''), nullif(p_c->>'tema',''), p_c->>'zona', p_c->>'idioma', nullif(p_c->>'origen','')) RETURNING * INTO v_c;
  RETURN jsonb_build_object('clave', v_c.clave, 'inicio', v_c.inicio, 'fin', v_c.fin);
END $$;

CREATE OR REPLACE FUNCTION agenda_ver(p_clave text) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_object('id', c.id, 'org_id', c.org_id, 'inicio', c.inicio, 'fin', c.fin, 'nombre', c.nombre, 'correo', c.correo, 'empresa', c.empresa, 'tema', c.tema,
    'idioma', c.idioma, 'zona', c.zona, 'sala', m.meeting_link, 'activa', coalesce(m.status = 'scheduled' AND c.cancelada_en IS NULL, false))
  FROM citas c LEFT JOIN meetings m ON m.id = c.meeting_id WHERE c.clave = p_clave;
$$;

CREATE OR REPLACE FUNCTION agenda_cancelar(p_clave text) RETURNS boolean
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_m uuid;
BEGIN
  UPDATE citas SET cancelada_en = now(), avisada = false WHERE clave = p_clave AND cancelada_en IS NULL AND inicio > now() RETURNING meeting_id INTO v_m;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE meetings SET status = 'cancelled' WHERE id = v_m AND status = 'scheduled';
  RETURN true;
END $$;

-- Las funciones quedan cerradas al público: solo el servidor.
DO $$
DECLARE f record;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS firma FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
           WHERE n.nspname = 'public' AND (p.proname LIKE 'envios\_%' OR p.proname LIKE 'agenda\_%') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.firma);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.firma);
  END LOOP;
END $$;
REVOKE ALL ON envios_ajustes, envios_mensajes, envios_bajas, envios_respuestas, envios_turnos, citas FROM anon, authenticated;
