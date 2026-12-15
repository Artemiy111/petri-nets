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

// Example layouts can put a transition under the floating toolbar. Dispatch the
// click on the transition shape so the test does not depend on canvas panning.
async function fireNode(page: Page, id: string) {
  await page
    .locator(`.react-flow__node[data-id="${id}"] [data-testid="transition"]`)
    .dispatchEvent('click')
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

test('switches language to Russian and Spanish and remembers the choice', async ({ page }) => {
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.locator('#language').click()
  await page.getByRole('option', { name: 'Русский' }).click()

  await expect(page.getByRole('button', { name: 'Экспорт' })).toBeVisible()
  await expect(page.getByText('Время: 0 у.е.')).toBeVisible()
  await expect(page.getByText('Временны́е сети Петри')).toBeVisible()

  await page.reload()
  await page.locator('[data-hydrated="true"]').waitFor()
  await expect(page.getByRole('button', { name: 'Экспорт' })).toBeVisible()

  await page.getByRole('button', { name: 'Настройки' }).click()
  await page.locator('#language').click()
  await page.getByRole('option', { name: 'Español' }).click()

  await expect(page.getByRole('button', { name: 'Exportar' })).toBeVisible()
  await expect(page.getByText('Tiempo: 0 u.t.')).toBeVisible()
})

test('loads the producer-consumer example and advances it', async ({ page }) => {
  await page.getByRole('combobox', { name: 'Examples' }).click()
  await page.getByRole('option', { name: 'Producer–Consumer' }).click()
  await expect(page.getByText('Example loaded')).toBeVisible()

  await expect(page.locator('.react-flow__node')).toHaveCount(4)
  await expect(page.locator('.react-flow__node[data-id="p1"] [data-testid="tokens"]')).toHaveText(
    '2',
  )

  await fireNode(page, 't1')
  await expect(page.locator('.react-flow__node[data-id="p1"] [data-testid="tokens"]')).toHaveText(
    '1',
  )
  await expect(page.locator('.react-flow__node[data-id="p2"] [data-testid="tokens"]')).toHaveCount(
    0,
  )

  await page.getByRole('button', { name: '+1', exact: true }).click()
  await expect(page.locator('.react-flow__node[data-id="p2"] [data-testid="tokens"]')).toHaveText(
    '1',
  )
})

test('mutual exclusion example keeps the mutex exclusive', async ({ page }) => {
  await page.getByRole('combobox', { name: 'Examples' }).click()
  await page.getByRole('option', { name: 'Mutual Exclusion' }).click()
  await expect(page.getByText('Example loaded')).toBeVisible()

  // Process A enters the critical section and takes the mutex token.
  await fireNode(page, 't1')
  await expect(page.locator('.react-flow__node[data-id="p5"] [data-testid="tokens"]')).toHaveCount(
    0,
  )
  await expect(page.locator('.react-flow__node[data-id="p2"] [data-testid="tokens"]')).toHaveText(
    '1',
  )

  // Process B cannot enter while A holds the mutex.
  await fireNode(page, 't3')
  await expect(page.locator('.react-flow__node[data-id="p4"] [data-testid="tokens"]')).toHaveCount(
    0,
  )

  // A exits and releases the mutex, then B can enter.
  await fireNode(page, 't2')
  await expect(page.locator('.react-flow__node[data-id="p5"] [data-testid="tokens"]')).toHaveText(
    '1',
  )
  await fireNode(page, 't3')
  await expect(page.locator('.react-flow__node[data-id="p4"] [data-testid="tokens"]')).toHaveText(
    '1',
  )
})

test('traffic light example cycles through timed transitions', async ({ page }) => {
  await page.getByRole('combobox', { name: 'Examples' }).click()
  await page.getByRole('option', { name: 'Traffic Light (timed)' }).click()
  await expect(page.getByText('Example loaded')).toBeVisible()

  await fireNode(page, 't1')
  await page.getByRole('button', { name: '+1', exact: true }).click()
  await expect(page.locator('.react-flow__node[data-id="p2"] [data-testid="tokens"]')).toHaveText(
    '1',
  )

  await fireNode(page, 't2')
  await page.getByRole('button', { name: '+1', exact: true }).click()
  await expect(page.locator('.react-flow__node[data-id="p3"] [data-testid="tokens"]')).toHaveText(
    '1',
  )
})

test('dining philosophers example takes and releases forks', async ({ page }) => {
  await page.getByRole('combobox', { name: 'Examples' }).click()
  await page.getByRole('option', { name: 'Dining Philosophers' }).click()
  await expect(page.getByText('Example loaded')).toBeVisible()

  await expect(page.locator('.react-flow__node')).toHaveCount(35)

  await fireNode(page, 't1')
  await expect(page.locator('.react-flow__node[data-id="p2"] [data-testid="tokens"]')).toHaveText(
    '1',
  )

  await fireNode(page, 't2')
  await expect(page.locator('.react-flow__node[data-id="p3"] [data-testid="tokens"]')).toHaveText(
    '1',
  )

  await fireNode(page, 't3')
  await page.getByRole('button', { name: '+1', exact: true }).click()
  await expect(page.locator('.react-flow__node[data-id="p1"] [data-testid="tokens"]')).toHaveText(
    '1',
  )
})

test('imports a textbook example file from disk', async ({ page }) => {
  await page
    .locator('input[type="file"]')
    .setInputFiles(fileURLToPath(new URL('../public/examples/assembly-line.json', import.meta.url)))
  await expect(page.getByText('Model imported')).toBeVisible()
  await expect(page.locator('.react-flow__node')).toHaveCount(5)
})
