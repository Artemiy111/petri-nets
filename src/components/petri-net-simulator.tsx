'use client'

import type React from 'react'

import { useState, useRef, useEffect, useMemo } from 'react'
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  type NodeTypes,
  type EdgeTypes,
  type ReactFlowInstance,
  Panel,
  MarkerType,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Button } from '@/components/ui/button'
import {
  CircleIcon,
  SquareIcon,
  RefreshCwIcon,
  SaveIcon,
  RotateCcwIcon,
  SettingsIcon,
  DownloadIcon,
  UploadIcon,
  ClockIcon,
} from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import { EXAMPLES } from '@/lib/examples'
import { LOCALE_NAMES, LOCALES, useI18n, type Locale } from '@/lib/i18n'
import PositionNode from './nodes/position-node'
import TransitionNode from './nodes/transition-node'
import PetriEdge from './edges/petri-edge'
import NodeEditContent from './node-edit-content'
import EdgeEditContent from './edge-edit-content'
import { DisplaySettingsProvider } from './display-settings'
import { usePetriNet } from '@/hooks/use-petri-net'
import { reportError } from '@/lib/monitoring'
import type { PetriEdge as PetriEdgeType, PetriNode } from '@/lib/petri-net'

type EditMenu =
  | { type: 'node'; node: PetriNode; x: number; y: number }
  | { type: 'edge'; edge: PetriEdgeType; x: number; y: number }

// Stable type maps: React Flow compares component identity on every render
const nodeTypes: NodeTypes = {
  position: PositionNode,
  transition: TransitionNode,
}

const edgeTypes: EdgeTypes = {
  petri: PetriEdge,
}

// Handle drag over for drag and drop from toolbar
function onDragOver(event: React.DragEvent<HTMLDivElement>) {
  event.preventDefault()
  event.dataTransfer.dropEffect = 'move'
}

// Handle drag start for toolbar items
function onDragStart(event: React.DragEvent<HTMLButtonElement>, nodeType: string) {
  event.dataTransfer.setData('application/reactflow', nodeType)
  event.dataTransfer.effectAllowed = 'move'
}

export default function PetriNetSimulator() {
  // Reference to the ReactFlow instance
  const [reactFlowInstance, setReactFlowInstance] = useState<ReactFlowInstance<
    PetriNode,
    PetriEdgeType
  > | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  // Marks the client tree as hydrated so tests and scripts wait for interactivity.
  useEffect(() => {
    rootRef.current?.setAttribute('data-hydrated', 'true')
  }, [])

  // Используем наш хук для работы с сетью Петри
  const petriNet = usePetriNet()
  const { t, locale, setLocale } = useI18n()
  const [selectedExample, setSelectedExample] = useState('')

  // Settings state
  const [showLabels, setShowLabels] = useState(true)
  const [showNumbers, setShowNumbers] = useState(true)
  const displaySettings = useMemo(() => ({ showLabels, showNumbers }), [showLabels, showNumbers])

  // Edit popover state
  const [editMenu, setEditMenu] = useState<EditMenu | null>(null)

  // Handle drop for drag and drop from toolbar
  function onDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault()

    if (!reactFlowInstance) return

    const type = event.dataTransfer.getData('application/reactflow')

    // Check if the dropped element is valid
    if (type !== 'position' && type !== 'transition') return

    const position = reactFlowInstance.screenToFlowPosition({
      x: event.clientX,
      y: event.clientY,
    })

    // Создаем новый узел через хук
    petriNet.createNode(type, position)
  }

  // Handle node right click to open edit popover
  function onNodeContextMenu(event: React.MouseEvent, node: PetriNode) {
    event.preventDefault()
    setEditMenu({ type: 'node', node, x: event.clientX, y: event.clientY })
  }

  // Handle edge right click to open edit popover
  function onEdgeContextMenu(event: React.MouseEvent, edge: PetriEdgeType) {
    event.preventDefault()
    setEditMenu({ type: 'edge', edge, x: event.clientX, y: event.clientY })
  }

  // Add keyboard event listener for deleting selected elements
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Delete') return

      // Find selected nodes
      const selectedNodes = petriNet.nodes.filter((node) => node.selected)
      if (selectedNodes.length > 0) {
        selectedNodes.forEach((node) => petriNet.deleteNode(node.id))
        return
      }

      // Find selected edges
      const selectedEdges = petriNet.edges.filter((edge) => edge.selected)
      if (selectedEdges.length > 0) {
        selectedEdges.forEach((edge) => petriNet.deleteEdge(edge.id))
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [petriNet])

  // Add event listener for transition firing
  useEffect(() => {
    const handleTransitionFire = (event: CustomEvent<{ id: string }>) => {
      const { id } = event.detail
      petriNet.startTransition(id)
    }

    document.addEventListener('transitionfire', handleTransitionFire as EventListener)
    return () => {
      document.removeEventListener('transitionfire', handleTransitionFire as EventListener)
    }
  }, [petriNet])

  // Export model to file
  function handleExport() {
    try {
      const modelJson = petriNet.exportModel()
      const blob = new Blob([modelJson], { type: 'application/json' })
      const url = URL.createObjectURL(blob)

      const link = document.createElement('a')
      link.href = url
      link.download = 'petri-net-model.json'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      toast.success(t('exportedTitle'), {
        description: t('exportedDescription'),
      })
    } catch (error) {
      reportError(error, { action: 'export-model' })
      toast.error(t('exportFailedTitle'), {
        description: t('exportFailedDescription'),
      })
    }
  }

  // Load a built-in textbook example from /examples
  async function handleLoadExample(exampleId: string) {
    const example = EXAMPLES.find((item) => item.id === exampleId)
    if (!example) return

    setSelectedExample(exampleId)
    try {
      const response = await fetch(`/examples/${example.id}.json`)
      if (!response.ok) throw new Error(`Example request failed with ${response.status}`)
      const content = await response.text()

      if (!petriNet.importModel(content)) throw new Error('Invalid example model')

      toast.success(t('exampleLoadedTitle'), {
        description: t('exampleLoadedDescription', { name: t(example.titleKey) }),
      })
    } catch (error) {
      reportError(error, { action: 'load-example', example: exampleId })
      toast.error(t('exampleFailedTitle'), {
        description: t('exampleFailedDescription'),
      })
    } finally {
      setSelectedExample('')
    }
  }

  // Import model from file
  function handleImport() {
    fileInputRef.current?.click()
  }

  // Handle file selection
  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.addEventListener('load', (e) => {
      try {
        const content = e.target?.result as string
        const success = petriNet.importModel(content)

        if (success) {
          toast.success(t('importedTitle'), {
            description: t('importedDescription'),
          })
        } else {
          toast.error(t('importFailedTitle'), {
            description: t('importFailedDescription'),
          })
        }
      } catch (error) {
        reportError(error, { action: 'import-model' })
        toast.error(t('importFailedTitle'), {
          description: t('importFailedDescription'),
        })
      }
    })
    reader.readAsText(file)

    // Reset the input so the same file can be selected again
    event.target.value = ''
  }

  // Handle save initial state
  function handleSaveInitialState() {
    petriNet.saveInitialState()
    toast.success(t('initialStateSavedTitle'), {
      description: t('initialStateSavedDescription'),
    })
  }

  // Handle reset to initial state
  function handleResetToInitialState() {
    if (!petriNet.resetToInitialState()) return

    toast.success(t('initialStateRestoredTitle'), {
      description: t('initialStateRestoredDescription'),
    })
  }

  // Handle reset canvas
  function handleResetCanvas() {
    petriNet.resetCanvas()
    toast.success(t('canvasResetTitle'), {
      description: t('canvasResetDescription'),
    })
  }

  const exampleItems = EXAMPLES.map((example) => ({
    value: example.id,
    label: t(example.titleKey),
  }))
  const languageItems = LOCALES.map((code) => ({ value: code, label: LOCALE_NAMES[code] }))

  return (
    <div ref={rootRef} className="h-screen w-full">
      <ReactFlowProvider>
        <DisplaySettingsProvider value={displaySettings}>
          <div className="h-full w-full">
            <ReactFlow
              nodes={petriNet.nodes}
              edges={petriNet.edges}
              onNodesChange={petriNet.onNodesChange}
              onEdgesChange={petriNet.onEdgesChange}
              onConnect={petriNet.onConnect}
              onInit={setReactFlowInstance}
              onDrop={onDrop}
              onDragOver={onDragOver}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodeContextMenu={onNodeContextMenu}
              onEdgeContextMenu={onEdgeContextMenu}
              onPaneClick={() => setEditMenu(null)}
              fitView
              snapToGrid
              snapGrid={[15, 15]}
              connectionLineStyle={{ stroke: '#000', strokeWidth: 2 }}
              defaultEdgeOptions={{
                type: 'petri',
                markerEnd: { type: MarkerType.ArrowClosed },
              }}
              proOptions={{ hideAttribution: true }}
            >
              <Background />
              <Controls />
              <Panel position="top-left" className="rounded-md bg-background p-2 shadow-md">
                <div className="mb-2 flex items-center gap-2 px-1">
                  <img src="/logo.svg" alt="" className="size-6" />
                  <span className="text-sm font-medium">{t('appName')}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    draggable
                    onDragStart={(event) => onDragStart(event, 'position')}
                  >
                    <CircleIcon />
                    {t('position')}
                  </Button>
                  <Button
                    variant="outline"
                    draggable
                    onDragStart={(event) => onDragStart(event, 'transition')}
                  >
                    <SquareIcon />
                    {t('transition')}
                  </Button>
                  <Button variant="outline" onClick={handleResetCanvas}>
                    <RefreshCwIcon />
                    {t('reset')}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleSaveInitialState}
                    disabled={petriNet.nodes.length === 0}
                  >
                    <SaveIcon />
                    {t('saveState')}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleResetToInitialState}
                    disabled={!petriNet.isInitialStateSaved}
                  >
                    <RotateCcwIcon />
                    {t('restoreState')}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleExport}
                    disabled={petriNet.nodes.length === 0}
                  >
                    <DownloadIcon />
                    {t('export')}
                  </Button>
                  <Button variant="outline" onClick={handleImport}>
                    <UploadIcon />
                    {t('import')}
                  </Button>
                  <Select
                    items={exampleItems}
                    value={selectedExample}
                    onValueChange={(value) => {
                      if (value) void handleLoadExample(String(value))
                    }}
                  >
                    <SelectTrigger aria-label={t('examples')} className="w-56">
                      <SelectValue placeholder={t('examples')} />
                    </SelectTrigger>
                    <SelectContent>
                      {exampleItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept=".json"
                    className="hidden"
                  />
                </div>
              </Panel>

              {/* Timer Panel */}
              <Panel
                position="bottom-center"
                className="mb-2 rounded-md bg-background p-2 shadow-md"
              >
                <div className="flex items-center gap-2">
                  <ClockIcon className="size-4" />
                  <span className="font-mono text-lg">{t('time', { time: petriNet.time })}</span>
                  <div className="flex gap-1">
                    <Button variant="outline" size="sm" onClick={petriNet.incrementTime}>
                      +1
                    </Button>
                    <Button variant="outline" size="sm" onClick={petriNet.resetTimer}>
                      {t('reset')}
                    </Button>
                  </div>
                </div>
              </Panel>

              {/* Settings Panel */}
              <Panel position="top-right" className="mt-2 mr-2">
                <Popover>
                  <PopoverTrigger
                    render={<Button variant="outline" size="icon" aria-label={t('settings')} />}
                  >
                    <SettingsIcon />
                  </PopoverTrigger>
                  <PopoverContent className="w-64">
                    <div className="flex flex-col gap-4">
                      <h3 className="font-medium">{t('displaySettings')}</h3>
                      <div className="flex items-center justify-between">
                        <Label htmlFor="show-labels">{t('showLabels')}</Label>
                        <Switch
                          id="show-labels"
                          checked={showLabels}
                          onCheckedChange={setShowLabels}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <Label htmlFor="show-numbers">{t('showNumbers')}</Label>
                        <Switch
                          id="show-numbers"
                          checked={showNumbers}
                          onCheckedChange={setShowNumbers}
                        />
                      </div>
                      <div className="flex flex-col gap-2">
                        <Label htmlFor="language">{t('language')}</Label>
                        <Select
                          items={languageItems}
                          value={locale}
                          onValueChange={(value) => {
                            if (value) setLocale(String(value) as Locale)
                          }}
                        >
                          <SelectTrigger
                            id="language"
                            aria-label={t('language')}
                            className="w-full"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {languageItems.map((item) => (
                              <SelectItem key={item.value} value={item.value}>
                                {item.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>
              </Panel>
            </ReactFlow>
          </div>
        </DisplaySettingsProvider>
      </ReactFlowProvider>

      {/* Edit Popover for the node or edge selected with the right mouse button */}
      {editMenu && (
        <div
          className="fixed z-50 min-w-72 rounded-md border bg-popover p-4 text-popover-foreground shadow-lg"
          style={{ left: `${editMenu.x}px`, top: `${editMenu.y}px` }}
        >
          {editMenu.type === 'node' ? (
            <NodeEditContent
              node={editMenu.node}
              onUpdate={petriNet.updateNodeData}
              onClose={() => setEditMenu(null)}
            />
          ) : (
            <EdgeEditContent
              edge={editMenu.edge}
              onUpdate={petriNet.updateEdgeData}
              onClose={() => setEditMenu(null)}
            />
          )}
        </div>
      )}
    </div>
  )
}
