import { test, expect, Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
const accounts = JSON.parse(readFileSync(new URL('../../.test-results/browser-accounts.json', import.meta.url), 'utf8'))
const shot = (name: string) => `../.test-results/${name}.png`

async function login(page: Page, account: { email: string; password: string }, as: 'Customer' | 'Admin' | 'Courier' = 'Customer') {
  await page.goto('/')
  await page.getByRole('radio', { name: as, exact: true }).check()
  await page.getByLabel('Email', { exact: true }).fill(account.email)
  await page.getByLabel('Password', { exact: true }).fill(account.password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
}

async function register(page: Page) {
  const account = { email: `customer-${randomUUID()}@example.com`, password: randomUUID() }
  await page.goto('/')
  await page.getByRole('button', { name: 'Create an account', exact: true }).click()
  await page.getByLabel('Full name').fill('Browser Customer')
  await page.getByLabel('Email', { exact: true }).fill(account.email)
  await page.getByLabel('Phone').fill('01012345678')
  await page.getByLabel('Password', { exact: true }).fill(account.password)
  await page.getByRole('button', { name: 'Register', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Account created')
  await login(page, account)
  return account
}

const nav = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name, exact: true }).click()

async function createOrder(page: Page, description: string) {
  await nav(page, 'Create Order')
  await page.getByLabel('Pickup location').fill('Cairo University')
  await page.getByLabel('Drop-off location').fill('Giza Library')
  await page.getByLabel('Package details', { exact: true }).fill(description)
  await page.getByLabel('Delivery time').fill('2030-12-10T15:00')
  await page.getByRole('button', { name: 'Submit order', exact: true }).click()
  await expect(page).toHaveURL(/#\/track\/\d+$/)
  const id = Number(page.url().split('/').pop())
  await expect(page.locator('.order-view h2')).toContainText(`Order #${id}`)
  await expect(page.locator('.order-view h2')).toContainText('Pending')
  await expect(page.getByRole('status')).toContainText(`Order #${id} created`)
  return id
}

/** Uses the admin "Assign Courier" page to assign the test courier to an order. */
async function assign(admin: Page, id: number) {
  await nav(admin, 'Assign Courier')
  await admin.getByRole('button', { name: 'Refresh orders' }).click()
  const select = admin.getByLabel(`Courier for order #${id}`, { exact: true })
  await select.selectOption(String(accounts.courier.id))
  await admin.locator('tr').filter({ has: select }).getByRole('button', { name: /^(Assign|Reassign)$/ }).click()
  await expect(admin.getByRole('status')).toContainText(`Order #${id} assigned to Demo Courier`)
}

test('customer, admin and courier complete a delivery and track its history', async ({ browser }) => {
  const customer = await browser.newPage()
  const admin = await browser.newPage()
  const courier = await browser.newPage()
  const errors: string[] = []
  for (const page of [customer, admin, courier]) page.on('pageerror', e => errors.push(e.message))

  await register(customer)
  await expect(customer.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()
  const description = `Books ${randomUUID()}`
  const id = await createOrder(customer, description)
  await expect(customer.locator('.progress li.next')).toContainText('Courier assigned')

  await login(admin, accounts.admin, 'Admin')
  await admin.screenshot({ path: shot('admin-dashboard'), fullPage: true })
  await assign(admin, id)
  await nav(admin, 'All Orders')
  await admin.getByLabel('Search').fill(description)
  const row = admin.locator('tbody tr').filter({ hasText: description })
  await expect(row).toContainText('Assigned')
  await row.getByRole('link', { name: 'Details' }).click()
  await expect(admin).toHaveURL(new RegExp(`#/order/${id}$`))
  await expect(admin.locator('.history-table tbody tr')).toHaveCount(2)
  await expect(admin.locator('.history-table')).toContainText('Courier assigned: Demo Courier')
  await admin.screenshot({ path: shot('admin-order-details'), fullPage: true })

  await login(courier, accounts.courier, 'Courier')
  await nav(courier, 'Accept / Decline Orders')
  await courier.locator('tbody tr').filter({ hasText: description }).getByRole('button', { name: 'Accept Order' }).click()
  await expect(courier.getByRole('status')).toContainText(`Order #${id} accepted`)
  await nav(courier, 'Update Delivery Status')
  const delivery = courier.locator('tbody tr').filter({ hasText: description })
  await delivery.getByRole('button', { name: 'Mark as Picked Up' }).click()
  await delivery.getByRole('button', { name: 'Start Transit' }).click()
  await courier.screenshot({ path: shot('courier-dashboard'), fullPage: true })
  await delivery.getByRole('button', { name: 'Confirm Delivered' }).click()
  await expect(delivery).toHaveCount(0)
  await nav(courier, 'Delivery History')
  const done = courier.locator('tbody tr').filter({ hasText: description })
  await expect(done).toContainText('Delivered')
  await done.getByRole('link', { name: 'Details' }).click()
  await expect(courier.locator('.history-table tbody tr')).toHaveCount(6)

  await nav(customer, 'My Orders')
  await customer.getByRole('button', { name: 'Refresh orders' }).click()
  const customerRow = customer.locator('tbody tr').filter({ hasText: description })
  await expect(customerRow).toContainText('Delivered')
  await customerRow.getByRole('link', { name: 'Track' }).click()
  await expect(customer.locator('.history-table tbody tr')).toHaveCount(6)
  await expect(customer.locator('.progress li.done')).toHaveCount(6)
  await customer.screenshot({ path: shot('customer-tracking'), fullPage: true })
  await nav(customer, 'Order History')
  await expect(customer.locator('tbody tr').filter({ hasText: description })).toContainText('Delivered')
  await customer.reload()
  await expect(customer.getByRole('heading', { name: 'Order History', exact: true })).toBeVisible()
  await nav(customer, 'Dashboard')
  await customer.screenshot({ path: shot('customer-dashboard'), fullPage: true })
  expect(errors).toEqual([])
  for (const page of [customer, admin, courier]) await page.close()
})

test('mobile customer cancellation, courier decline and admin reassignment', async ({ browser }) => {
  const customer = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const admin = await browser.newPage()
  const courier = await browser.newPage()
  await register(customer)
  const declined = `Decline ${randomUUID()}`
  const declinedId = await createOrder(customer, declined)
  const cancelId = await createOrder(customer, `Cancel ${randomUUID()}`)

  await login(admin, accounts.admin, 'Admin')
  await assign(admin, declinedId)
  await login(courier, accounts.courier, 'Courier')
  await nav(courier, 'Accept / Decline Orders')
  const row = courier.locator('tbody tr').filter({ hasText: declined })
  await row.getByRole('button', { name: 'Decline' }).click()
  await courier.getByRole('dialog').getByRole('button', { name: 'Confirm Decline' }).click()
  await expect(row).toHaveCount(0)

  // A declined order is Pending again and can be assigned again, then reassigned.
  await assign(admin, declinedId)
  const select = admin.getByLabel(`Courier for order #${declinedId}`, { exact: true })
  await expect(admin.locator('tr').filter({ has: select })).toContainText('Assigned')
  await expect(select.locator(`option[value="${accounts.courier.id}"]`)).toBeDisabled()
  await expect(admin.locator('tr').filter({ has: select }).getByRole('button', { name: 'Reassign' })).toBeVisible()

  await nav(customer, 'My Orders')
  await customer.getByRole('button', { name: 'Refresh orders' }).click()
  const cancelRow = customer.locator('tbody tr').filter({ hasText: `#${cancelId}` }).first()
  await cancelRow.getByRole('button', { name: 'Cancel order' }).click()
  await customer.getByRole('dialog').getByRole('button', { name: 'Yes, cancel order' }).click()
  await expect(customer.getByRole('status')).toContainText(`Order #${cancelId} was cancelled`)
  await expect(cancelRow).toContainText('Cancelled')
  await expect(cancelRow.getByRole('button', { name: 'Cancel order' })).toHaveCount(0)
  await customer.screenshot({ path: shot('customer-mobile'), fullPage: true })
  expect(await customer.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

  await customer.evaluate(() => localStorage.setItem('token', 'invalid-token'))
  await customer.getByRole('button', { name: 'Refresh orders' }).click()
  await expect(customer.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible()
  await expect(customer.getByRole('status')).toContainText('session expired')
  for (const page of [customer, admin, courier]) await page.close()
})

test('roles stay separated in the UI and the API', async ({ browser, request }) => {
  const customer = await browser.newPage()
  await register(customer)
  await customer.goto('/#/couriers')
  await expect(customer.getByRole('link', { name: 'Create Order' })).toBeVisible()
  await expect(customer.getByRole('link', { name: 'Couriers' })).toHaveCount(0)
  await expect(customer.getByRole('link', { name: 'Assign Courier' })).toHaveCount(0)
  const token = await customer.evaluate(() => localStorage.getItem('token'))
  const asCustomer = { headers: { Authorization: `Bearer ${token}` } }
  expect((await request.get('/api/admin/orders', asCustomer)).status()).toBe(403)
  expect((await request.get('/api/courier/orders', asCustomer)).status()).toBe(403)

  const escalation = await request.post('/api/auth/register', {
    data: { name: 'Mallory', email: `mallory-${randomUUID()}@example.com`, phone: '01000000000', password: randomUUID(), role: 'ADMIN' }
  })
  expect(escalation.status()).toBe(422)
  await customer.close()
})

test('sign-in refuses a user type that does not match the account', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('radio', { name: 'Admin', exact: true }).check()
  await page.getByLabel('Email', { exact: true }).fill(accounts.courier.email)
  await page.getByLabel('Password', { exact: true }).fill(accounts.courier.password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('This account is registered as Courier, not Admin')
  await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull()

  await page.getByRole('radio', { name: 'Courier', exact: true }).check()
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Accept / Decline Orders' })).toBeVisible()
})

test('admin manages orders from the table and sees courier assignments', async ({ browser }) => {
  const customer = await browser.newPage()
  const admin = await browser.newPage()
  await register(customer)
  const description = `Manage ${randomUUID()}`
  const id = await createOrder(customer, description)

  await login(admin, accounts.admin, 'Admin')
  await assign(admin, id)
  await nav(admin, 'Couriers')
  await expect(admin.locator('tbody tr').filter({ hasText: 'Demo Courier' }).getByRole('link', { name: `#${id}`, exact: true })).toBeVisible()

  await nav(admin, 'All Orders')
  await admin.getByLabel('Search').fill(description)
  const row = admin.locator('tbody tr').filter({ hasText: description })
  await row.getByLabel(`New status for order #${id}`).selectOption('CANCELLED')
  await row.getByRole('button', { name: 'Update' }).click()
  await expect(admin.getByRole('status')).toContainText(`Order #${id} changed to Cancelled`)
  await expect(row).toContainText('Cancelled')

  await row.getByRole('button', { name: 'Delete' }).click()
  await admin.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(admin.getByRole('status')).toContainText(`Order #${id} was deleted`)
  await expect(row).toHaveCount(0)
  for (const page of [customer, admin]) await page.close()
})
