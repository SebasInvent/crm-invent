-- 028_envios_reloj.sql — El reloj de los envíos: cada diez minutos la base le avisa a Control.
-- Se corre aparte y de último, cuando Zoho ya está conectado. Con el envío apagado solo lee respuestas.
-- Para quitarlo:  SELECT cron.unschedule('envios-turno');

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

CREATE OR REPLACE FUNCTION envios_pedir_turno() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v uuid;
BEGIN
  DELETE FROM envios_turnos WHERE creado < now() - interval '1 day';
  IF NOT EXISTS (SELECT 1 FROM envios_ajustes WHERE zoho_refresh IS NOT NULL) THEN RETURN; END IF;
  INSERT INTO envios_turnos DEFAULT VALUES RETURNING pase INTO v;
  PERFORM net.http_post(url := 'https://control.inventagency.co/api/envios/turno',
    headers := '{"Content-Type":"application/json"}'::jsonb, body := jsonb_build_object('pase', v), timeout_milliseconds := 55000);
END $$;
REVOKE ALL ON FUNCTION envios_pedir_turno() FROM PUBLIC, anon, authenticated;

SELECT cron.schedule('envios-turno', '*/10 * * * *', 'SELECT public.envios_pedir_turno()');
