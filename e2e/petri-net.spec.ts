import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

const FIXTURE = fileURLToPath(new URL('./fixtures/net.json', import.meta.url))

async function importNet(page: Page) {
  await page.locator('input[type="file"]').setInputFiles(FIXTURE)
  await expect(page.getByText('Model imported')).toBeVisible()
}

async function fireTransition(page: Page) {
  await page.locator('.react-flow__node[data-id="t1"]').click()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.locator('[data-hydrated="true"]').waitFor()
  await expect(page.locator('.react-flow')).toBeVisible()
})

test('renders the simulator toolbar and canvas', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Position' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Transition' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Export' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Import' })).toBeVisible()
  await expect(page.getByText('Time: 0 u.t.')).toBeVisible()
})

test('drops a position node from the toolbar onto the canvas', async ({ page }) => {
  const dataTransfer = await page.evaluateHandle(() => new DataTransfer())

  await page.getByRole('button', { name: 'Position' }).dispatchEvent('dragstart', { dataTransfer })

  const pane = page.locator('.react-flow__pane')
  const box = await pane.boundingBox()
  if (!box) throw new Error('Canvas has no bounding box')

  await pane.dispatchEvent('dragover', {
    dataTransfer,
    clientX: box.x + box.width / 2,
    clientY: box.y + box.height / 2,
  })
  await pane.dispatchEvent('drop', {
    dataTransfer,
    clientX: box.x + box.width / 2,
    clientY: box.y + box.height / 2,
  })

  await expect(page.locator('.react-flow__node')).toHaveCount(1)
  await expect(page.locator('.react-flow__node[data-id="position-0"]')).toBeVisible()
})

test('imports a model and fires a transition without delay', async ({ page }) => {
  await importNet(page)

  await expect(page.locator('.react-flow__node')).toHaveCount(3)
  await expect(page.locator('.react-flow__edge')).toHaveCount(2)
  await expect(page.locator('.react-flow__node[data-id="p1"] [data-testid="tokens"]')).toHaveText(
    '1',
  )
  await expect(page.locator('.react-flow__node[data-id="p2"] [data-testid="tokens"]')).toHaveCount(
    0,
  )

  await fireTransition(page)

  await expect(page.locator('.react-flow__node[data-id="p1"] [data-testid="tokens"]')).toHaveCount(
    0,
  )
  await expect(page.locator('.react-flow__node[data-id="p2"] [data-testid="tokens"]')).toHaveText(
    '1',
  )
})

test('waits for the transition delay while time advances', async ({ page }) => {
  await importNet(page)

  await page.locator('.react-flow__node[data-id="t1"]').click({ button: 'right' })
  await expect(page.getByRole('heading', { name: 'Edit Transition' })).toBeVisible()
  await page.locator('#delay').fill('2')
  await page.getByRole('button', { name: 'Save', exact: true }).click()

  await fireTransition(page)

  // Tokens left the input and the transition waits for two time units.
  await expect(page.locator('.react-flow__node[data-id="p1"] [data-testid="tokens"]')).toHaveCount(
    0,
  )
  await expect(page.locator('.react-flow__node[data-id="p2"] [data-testid="tokens"]')).toHaveCount(
    0,
  )

  await page.getByRole('button', { name: '+1', exact: true }).click()
  await page.getByRole('button', { name: '+1', exact: true }).click()

  await expect(page.getByText('Time: 2 u.t.')).toBeVisible()
  await expect(page.locator('.react-flow__node[data-id="p2"] [data-testid="tokens"]')).toHaveText(
    '1',
  )
})

test('edits token count and edge weight through context menus', async ({ page }) => {
  await importNet(page)

  await page.locator('.react-flow__node[data-id="p1"]').click({ button: 'right' })
  await expect(page.getByRole('heading', { name: 'Edit Position' })).toBeVisible()
  await page.locator('#tokens').fill('3')
  await page.locator('#label').fill('Start')
  await page.getByRole('button', { name: 'Save', exact: true }).click()

  await expect(page.locator('.react-flow__node[data-id="p1"] [data-testid="tokens"]')).toHaveText(
    '3',
  )
  await expect(page.locator('.react-flow__node[data-id="p1"]')).toContainText('Start')

  await page.locator('.react-flow__edge[data-id="e1"]').click({ button: 'right', force: true })
  await expect(page.getByRole('heading', { name: 'Edit Edge' })).toBeVisible()
  await page.locator('#weight').fill('2')
  await page.getByRole('button', { name: 'Save', exact: true }).click()

  // Weight above one is drawn on the edge.
  await expect(page.locator('.react-flow__edge[data-id="e1"]')).toContainText('2')
})

test('saves and restores the initial state', async ({ page }) => {
  await importNet(page)

  await page.getByRole('button', { name: 'Save State' }).click()
  await expect(page.getByText('Initial state saved')).toBeVisible()

  await fireTransition(page)
  await page.getByRole('button', { name: '+1', exact: true }).click()
  await expect(page.locator('.react-flow__node[data-id="p2"] [data-testid="tokens"]')).toHaveText(
    '1',
  )

  await page.getByRole('button', { name: 'Restore State' }).click()
  await expect(page.getByText('Initial state restored')).toBeVisible()
  await expect(page.locator('.react-flow__node[data-id="p1"] [data-testid="tokens"]')).toHaveText(
    '1',
  )
  await expect(page.locator('.react-flow__node[data-id="p2"] [data-testid="tokens"]')).toHaveCount(
    0,
  )
  await expect(page.getByText('Time: 0 u.t.')).toBeVisible()
})

test('exports the model as a JSON file', async ({ page }) => {
  await importNet(page)

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export' }).click(),
  ])

  expect(download.suggestedFilename()).toBe('petri-net-model.json')
  const path = await download.path()
  const model = JSON.parse(await readFile(path, 'utf8')) as {
    nodes: Array<{ id: string }>
    edges: Array<{ id: string }>
  }

  expect(model.nodes.map((node) => node.id)).toEqual(['p1', 't1', 'p2'])
  expect(model.edges.map((edge) => edge.id)).toEqual(['e1', 'e2'])
})

test('shows an error when importing an invalid file', async ({ page }) => {
  await page.locator('input[type="file"]').setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('not a petri net'),
  })

  await expect(page.getByText('Import failed')).toBeVisible()
  await expect(page.locator('.react-flow__node')).toHaveCount(0)
})

test('resets the canvas and deletes a selected node with Delete', async ({ page }) => {
  await importNet(page)

  await page.locator('.react-flow__node[data-id="p2"]').click()
  await page.keyboard.press('Delete')
  await expect(page.locator('.react-flow__node')).toHaveCount(2)
  await expect(page.locator('.react-flow__node[data-id="p2"]')).toHaveCount(0)

  await page.getByRole('button', { name: 'Reset', exact: true }).first().click()
  await expect(page.getByText('Canvas reset')).toBeVisible()
  await expect(page.locator('.react-flow__node')).toHaveCount(0)
  await expect(page.locator('.react-flow__edge')).toHaveCount(0)
})

test('resets the timer', async ({ page }) => {
  await page.getByRole('button', { name: '+1', exact: true }).click()
  await page.getByRole('button', { name: '+1', exact: true }).click()
  await expect(page.getByText('Time: 2 u.t.')).toBeVisible()

  await page.getByRole('button', { name: 'Reset', exact: true }).last().click()
  await expect(page.getByText('Time: 0 u.t.')).toBeVisible()
})
