import { test, expect } from '@playwright/test'

// Sin sesión: la oficina trae nombres y correos de clientes, así que nada puede salir.
test.describe('Oficina sin sesión', () => {
  test('la página lleva al inicio de sesión', async ({ page }) => {
    await page.goto('/dashboard/oficina')
    await expect(page).toHaveURL(/\/login\?redirect=%2Fdashboard%2Foficina/)
  })

  test('la maqueta suelta no muestra datos y pide entrar', async ({ page }) => {
    await page.goto('/oficina/index.html')
    await expect(page.getByText('Inicia sesión para ver la oficina.')).toBeVisible()
    await expect(page.locator('#ficha')).toBeEmpty()
  })

  test('no lee sin sesión ni guarda sin firma', async ({ request }) => {
    expect((await request.get('/api/oficina/estado')).status()).toBe(401)
    expect((await request.post('/api/oficina/estado', { data: {} })).status()).toBe(401)
  })
})
