import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { TaskProject, TaskStatus } from '@/types/index';
import { calculateCPM, isCriticalEdge, EPS, fmt, type CPMNode } from '@/utils/cpm';
import { statusTranslations } from '@/locales/es';

type NetworkDiagramModalProps = {
    tasks: TaskProject[]
}

// Nodo de tarea (formato "actividad en el nodo")
const NODE_W = 132
const NODE_H = 78
const ROW_H = NODE_H / 3
const CELL_W = NODE_W / 3
// Nodos Inicio / Fin
const TERMINAL_R = 26

const COL_WIDTH = 200
const ROW_HEIGHT = 115
const PADDING = 70

const CRITICAL = '#dc2626'
const NORMAL = '#64748b'

// Estado actual de la tarea: mismos colores que las columnas del tablero (TaskList)
const STATUS_R = 10
// Las tareas bloqueadas (pendientes con predecesoras sin completar) se dibujan desvanecidas
const BLOCKED_OPACITY = 0.35
const STATUS_ORDER: TaskStatus[] = ['pending', 'onHold', 'inProgress', 'underReview', 'completed']
const STATUS_COLORS: Record<TaskStatus, string> = {
    pending: '#64748b',     // slate-500
    onHold: '#3b82f6',      // blue-500
    inProgress: '#ef4444',  // red-500
    underReview: '#f59e0b', // amber-500
    completed: '#10b981'    // emerald-500
}
// Símbolo dentro del círculo, para no depender solo del color
const STATUS_ICONS: Record<TaskStatus, string> = {
    pending: '',
    onHold: 'II',
    inProgress: '▶',
    underReview: '?',
    completed: '✓'
}

type Point = { x: number, y: number }
type Shape = Point & { kind: 'task' | 'terminal' }
type Edge = { from: Shape, to: Shape, critical: boolean, faded: boolean, key: string }

export default function NetworkDiagramModal({ tasks }: NetworkDiagramModalProps) {

    const navigate = useNavigate()
    const location = useLocation()
    const show = new URLSearchParams(location.search).get('network') === 'true'
    const close = () => navigate(location.pathname, { replace: true })
    const openTask = (taskId: string) => navigate(location.pathname + `?viewTask=${taskId}`)

    const { ref: panRef, dragging, onMouseDown, onClickCapture } = useDragToScroll()

    const result = useMemo(() => calculateCPM(tasks), [tasks])

    // Bloqueada = pendiente y con alguna predecesora que aún no se completa
    const isBlocked = useCallback((node: CPMNode) =>
        node.status === 'pending' &&
        node.predecessors.some(id => result.ok && result.nodes.find(predecessor => predecessor.id === id)?.status !== 'completed'),
    [result])

    const diagram = useMemo(() => {
        if (!result.ok) return null
        const { nodes } = result

        // Agrupar por columna; ordenar cada columna según la posición de sus predecesoras
        const maxLevel = Math.max(...nodes.map(n => n.level))
        const columns: CPMNode[][] = Array.from({ length: maxLevel + 1 }, () => [])
        nodes.forEach(n => columns[n.level].push(n))

        const rowOf = new Map<string, number>()
        const avgRow = (n: CPMNode) => n.predecessors.length
            ? n.predecessors.reduce((sum, p) => sum + (rowOf.get(p) ?? 0), 0) / n.predecessors.length
            : 0
        columns.forEach(col => {
            col.sort((a, b) => avgRow(a) - avgRow(b))
            col.forEach((n, i) => rowOf.set(n.id, i))
        })

        const maxRows = Math.max(...columns.map(c => c.length))
        const height = PADDING * 2 + (maxRows - 1) * ROW_HEIGHT
        const totalCols = maxLevel + 3 // + Inicio y Fin
        const width = PADDING * 2 + (totalCols - 1) * COL_WIDTH

        const pos = new Map<string, Shape>()
        columns.forEach((col, level) => {
            const offset = (maxRows - col.length) * ROW_HEIGHT / 2
            col.forEach((n, i) => pos.set(n.id, {
                kind: 'task',
                x: PADDING + (level + 1) * COL_WIDTH,
                y: PADDING + offset + i * ROW_HEIGHT
            }))
        })
        const start: Shape = { kind: 'terminal', x: PADDING, y: height / 2 }
        const end: Shape = { kind: 'terminal', x: PADDING + (totalCols - 1) * COL_WIDTH, y: height / 2 }

        const edges: Edge[] = []
        nodes.forEach(n => {
            if (n.predecessors.length === 0) {
                edges.push({ from: start, to: pos.get(n.id)!, critical: n.critical, faded: isBlocked(n), key: `start-${n.id}` })
            }
            n.successors.forEach(s => {
                const succ = nodes.find(x => x.id === s)!
                edges.push({ from: pos.get(n.id)!, to: pos.get(s)!, critical: isCriticalEdge(n, succ), faded: isBlocked(n) || isBlocked(succ), key: `${n.id}-${s}` })
            })
            if (n.successors.length === 0) {
                edges.push({ from: pos.get(n.id)!, to: end, critical: n.critical && Math.abs(n.ef - result.duration) < EPS, faded: isBlocked(n), key: `${n.id}-end` })
            }
        })

        return { width, height, pos, start, end, edges }
    }, [result, isBlocked])

    return (
        <Transition appear show={show} as={Fragment}>
            <Dialog as="div" className="relative z-10" onClose={close}>
                <Transition.Child
                    as={Fragment}
                    enter="ease-out duration-300" enterFrom="opacity-0" enterTo="opacity-100"
                    leave="ease-in duration-200" leaveFrom="opacity-100" leaveTo="opacity-0"
                >
                    <div className="fixed inset-0 bg-black/60" />
                </Transition.Child>

                <div className="fixed inset-0 overflow-y-auto">
                    <div className="flex min-h-full items-center justify-center p-4 text-center">
                        <Transition.Child
                            as={Fragment}
                            enter="ease-out duration-300" enterFrom="opacity-0 scale-95" enterTo="opacity-100 scale-100"
                            leave="ease-in duration-200" leaveFrom="opacity-100 scale-100" leaveTo="opacity-0 scale-95"
                        >
                            <Dialog.Panel className="w-full max-w-6xl transform overflow-hidden rounded-2xl bg-white text-left align-middle shadow-xl transition-all p-10">
                                <div className="flex justify-between items-start">
                                    <Dialog.Title as="h3" className="font-black text-4xl my-5">
                                        Diagrama de Red
                                    </Dialog.Title>
                                    <button
                                        type="button"
                                        onClick={close}
                                        className="text-slate-500 hover:text-slate-800 text-3xl font-bold cursor-pointer"
                                        aria-label="Cerrar"
                                    >×</button>
                                </div>

                                {!result.ok || !diagram ? (
                                    <p className="text-xl text-red-600 font-bold">{!result.ok ? result.error : ''}</p>
                                ) : (
                                    <>
                                        <div className="flex flex-wrap gap-x-8 gap-y-2 text-lg mb-5">
                                            <p>
                                                <span className="font-bold">Duración total: </span>
                                                {fmt(result.duration)} {result.duration === 1 ? 'día' : 'días'}
                                            </p>
                                            <p>
                                                <span className="font-bold">Ruta crítica: </span>
                                                <span className="text-red-600 font-bold">
                                                    {result.criticalPaths.map(p => p.join(' → ')).join('  |  ')}
                                                </span>
                                            </p>
                                            <p>
                                                <span className="font-bold">Avance: </span>
                                                {result.nodes.filter(n => n.status === 'completed').length} de {result.nodes.length} tareas completadas
                                            </p>
                                        </div>

                                        <div
                                            ref={panRef}
                                            onMouseDown={onMouseDown}
                                            onClickCapture={onClickCapture}
                                            className={`overflow-auto border border-slate-200 rounded-lg bg-slate-50 select-none ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
                                        >
                                            <svg width={diagram.width} height={diagram.height} className="block">
                                                <defs>
                                                    <marker id="arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
                                                        <path d="M0,0 L10,5 L0,10 z" fill={NORMAL} />
                                                    </marker>
                                                    <marker id="arrow-critical" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
                                                        <path d="M0,0 L10,5 L0,10 z" fill={CRITICAL} />
                                                    </marker>
                                                </defs>

                                                {/* Las aristas normales primero para que las críticas queden encima */}
                                                {[...diagram.edges].sort((a, b) => Number(a.critical) - Number(b.critical)).map(edge => {
                                                    const { x1, y1, x2, y2 } = trimLine(edge.from, edge.to)
                                                    return (
                                                        <line
                                                            key={edge.key}
                                                            x1={x1} y1={y1} x2={x2} y2={y2}
                                                            stroke={edge.critical ? CRITICAL : NORMAL}
                                                            strokeWidth={edge.critical ? 3 : 1.5}
                                                            markerEnd={`url(#${edge.critical ? 'arrow-critical' : 'arrow'})`}
                                                            opacity={edge.faded ? BLOCKED_OPACITY : 1}
                                                        />
                                                    )
                                                })}

                                                <TerminalNode point={diagram.start} label="Inicio" />
                                                <TerminalNode point={diagram.end} label="Fin" />

                                                {result.nodes.map(node => (
                                                    <TaskNode
                                                        key={node.id}
                                                        node={node}
                                                        blocked={isBlocked(node)}
                                                        point={diagram.pos.get(node.id)!}
                                                        onClick={() => openTask(node.id)}
                                                    />
                                                ))}
                                            </svg>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-6 mt-4 text-sm text-slate-600">
                                            <NodeLegend />
                                            <span className="flex items-center gap-2">
                                                <span className="inline-block w-4 h-4 border-2" style={{ borderColor: CRITICAL, background: '#fee2e2' }} />
                                                Tarea crítica (holgura 0)
                                            </span>
                                            <span className="flex items-center gap-2">
                                                <span className="inline-block w-4 h-4 border bg-white" style={{ borderColor: NORMAL }} />
                                                Tarea con holgura
                                            </span>
                                            <span className="text-slate-400">Haz clic en una tarea para verla · arrastra el diagrama para recorrerlo</span>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-3 text-sm text-slate-600">
                                            <span className="font-bold">Estado en el diagrama:</span>
                                            {STATUS_ORDER.map(status => {
                                                const count = result.nodes.filter(n => n.status === status).length
                                                return (
                                                    <span key={status} className="flex items-center gap-2">
                                                        <svg width={STATUS_R * 2 + 4} height={STATUS_R * 2 + 4}>
                                                            <StatusBadge status={status} cx={STATUS_R + 2} cy={STATUS_R + 2} />
                                                        </svg>
                                                        {statusTranslations[status]} ({count})
                                                    </span>
                                                )
                                            })}
                                            <span className="flex items-center gap-2">
                                                <span className="inline-block w-4 h-4 border bg-white" style={{ borderColor: NORMAL, opacity: BLOCKED_OPACITY }} />
                                                Bloqueada, se ve desvanecida ({result.nodes.filter(isBlocked).length})
                                            </span>
                                        </div>
                                    </>
                                )}
                            </Dialog.Panel>
                        </Transition.Child>
                    </div>
                </div>
            </Dialog>
        </Transition>
    )
}

/**
 * Nodo de tarea:
 *   Inicio temprano | Duración | Fin temprano
 *                   ID
 *   Inicio tardío   | Holgura  | Fin tardío
 */
function TaskNode({ node, blocked, point, onClick }: { node: CPMNode, blocked: boolean, point: Point, onClick: () => void }) {
    const status = node.status
    const color = node.critical ? CRITICAL : NORMAL
    const x = point.x - NODE_W / 2
    const y = point.y - NODE_H / 2
    const strokeWidth = node.critical ? 2.5 : 1.5

    const top = [node.es, node.duration, node.ef]
    const bottom = [node.ls, node.slack, node.lf]

    return (
        <g onClick={onClick} className="cursor-pointer group" opacity={blocked ? BLOCKED_OPACITY : 1}>
            <title>{`${node.name} · Estado: ${statusTranslations[status]}${blocked ? ' (bloqueada: espera predecesoras)' : ''}`}</title>
            <rect
                x={x} y={y} width={NODE_W} height={NODE_H} rx={4}
                fill={node.critical ? '#fee2e2' : '#ffffff'}
                stroke={color} strokeWidth={strokeWidth}
                className="transition-opacity group-hover:opacity-80"
            />
            {/* separadores horizontales */}
            <line x1={x} y1={y + ROW_H} x2={x + NODE_W} y2={y + ROW_H} stroke={color} strokeWidth={1} />
            <line x1={x} y1={y + ROW_H * 2} x2={x + NODE_W} y2={y + ROW_H * 2} stroke={color} strokeWidth={1} />
            {/* separadores verticales (fila superior e inferior) */}
            {[1, 2].map(i => (
                <Fragment key={i}>
                    <line x1={x + CELL_W * i} y1={y} x2={x + CELL_W * i} y2={y + ROW_H} stroke={color} strokeWidth={1} />
                    <line x1={x + CELL_W * i} y1={y + ROW_H * 2} x2={x + CELL_W * i} y2={y + NODE_H} stroke={color} strokeWidth={1} />
                </Fragment>
            ))}

            {top.map((value, i) => (
                <text key={`t${i}`} x={x + CELL_W * i + CELL_W / 2} y={y + ROW_H / 2}
                    textAnchor="middle" dominantBaseline="central" fontSize={11} fill="#334155">
                    {fmt(value)}
                </text>
            ))}

            <text x={point.x} y={point.y}
                textAnchor="middle" dominantBaseline="central"
                fontSize={14} fontWeight={900} fill={node.critical ? CRITICAL : '#1e293b'}>
                {node.code}
            </text>

            {bottom.map((value, i) => (
                <text key={`b${i}`} x={x + CELL_W * i + CELL_W / 2} y={y + ROW_H * 2 + ROW_H / 2}
                    textAnchor="middle" dominantBaseline="central" fontSize={11}
                    fill={i === 1 && node.critical ? CRITICAL : '#334155'}
                    fontWeight={i === 1 ? 700 : 400}>
                    {fmt(value)}
                </text>
            ))}

            {/* Estado actual de la tarea en la esquina superior derecha */}
            <StatusBadge status={status} cx={x + NODE_W} cy={y} />
        </g>
    )
}

/** Círculo de color con símbolo que indica el estado actual de la tarea */
function StatusBadge({ status, cx, cy }: { status: TaskStatus, cx: number, cy: number }) {
    return (
        <g>
            <circle cx={cx} cy={cy} r={STATUS_R} fill={STATUS_COLORS[status]} stroke="#ffffff" strokeWidth={2} />
            <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central"
                fontSize={status === 'onHold' ? 8 : 11} fontWeight={900} fill="#ffffff">
                {STATUS_ICONS[status]}
            </text>
        </g>
    )
}

function TerminalNode({ point, label }: { point: Point, label: string }) {
    return (
        <g>
            <circle cx={point.x} cy={point.y} r={TERMINAL_R} fill="#f1f5f9" stroke={NORMAL} strokeWidth={1.5} strokeDasharray="4 3" />
            <text x={point.x} y={point.y} textAnchor="middle" dominantBaseline="central" fontSize={12} fill={NORMAL}>
                {label}
            </text>
        </g>
    )
}

/**
 * Permite recorrer el diagrama arrastrando con el mouse (además de la rueda/barras).
 * Si el mouse se movió más de unos píxeles se considera arrastre y no se abre la tarea.
 */
function useDragToScroll() {
    const ref = useRef<HTMLDivElement>(null)
    const drag = useRef({ active: false, moved: false, x: 0, y: 0, left: 0, top: 0 })
    const [dragging, setDragging] = useState(false)

    useEffect(() => {
        const onMove = (e: MouseEvent) => {
            const d = drag.current
            const el = ref.current
            if (!d.active || !el) return
            const dx = e.clientX - d.x
            const dy = e.clientY - d.y
            if (!d.moved && Math.hypot(dx, dy) > 4) {
                d.moved = true
                setDragging(true)
            }
            if (d.moved) {
                el.scrollLeft = d.left - dx
                el.scrollTop = d.top - dy
            }
        }
        const onUp = () => {
            if (!drag.current.active) return
            drag.current.active = false
            setDragging(false)
        }
        window.addEventListener('mousemove', onMove)
        window.addEventListener('mouseup', onUp)
        return () => {
            window.removeEventListener('mousemove', onMove)
            window.removeEventListener('mouseup', onUp)
        }
    }, [])

    const onMouseDown = (e: ReactMouseEvent) => {
        if (e.button !== 0 || !ref.current) return
        e.preventDefault() // evita seleccionar texto mientras se arrastra
        drag.current = { active: true, moved: false, x: e.clientX, y: e.clientY, left: ref.current.scrollLeft, top: ref.current.scrollTop }
    }

    // Después de arrastrar, el clic no debe abrir la tarea que quedó bajo el mouse
    const onClickCapture = (e: ReactMouseEvent) => {
        if (drag.current.moved) {
            e.stopPropagation()
            e.preventDefault()
            drag.current.moved = false
        }
    }

    return { ref, dragging, onMouseDown, onClickCapture }
}

/** Leyenda del formato de cada nodo */
function NodeLegend() {
    const cell = 'border border-slate-400 px-1.5 py-0.5 text-center'
    return (
        <table className="text-[11px] bg-white border-collapse">
            <tbody>
                <tr><td className={cell}>Inicio temprano</td><td className={cell}>Duración</td><td className={cell}>Fin temprano</td></tr>
                <tr><td className={`${cell} font-bold`} colSpan={3}>ID de la tarea</td></tr>
                <tr><td className={cell}>Inicio tardío</td><td className={cell}>Holgura</td><td className={cell}>Fin tardío</td></tr>
            </tbody>
        </table>
    )
}

/** Distancia del centro al borde de la figura en la dirección (ux, uy) */
function borderDistance(shape: Shape, ux: number, uy: number) {
    if (shape.kind === 'terminal') return TERMINAL_R
    const tx = Math.abs(ux) > 1e-9 ? (NODE_W / 2) / Math.abs(ux) : Infinity
    const ty = Math.abs(uy) > 1e-9 ? (NODE_H / 2) / Math.abs(uy) : Infinity
    return Math.min(tx, ty)
}

/** Recorta la línea para que empiece y termine en el borde de cada figura */
function trimLine(from: Shape, to: Shape) {
    const dx = to.x - from.x
    const dy = to.y - from.y
    const len = Math.hypot(dx, dy) || 1
    const ux = dx / len
    const uy = dy / len
    const d1 = borderDistance(from, ux, uy)
    const d2 = borderDistance(to, ux, uy) + 2
    return {
        x1: from.x + ux * d1,
        y1: from.y + uy * d1,
        x2: to.x - ux * d2,
        y2: to.y - uy * d2
    }
}
