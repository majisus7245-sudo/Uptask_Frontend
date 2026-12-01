import { Fragment, useMemo } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { TaskProject } from '@/types/index';
import { calculateCPM, isCriticalEdge, EPS, fmt, type CPMNode } from '@/utils/cpm';

type NetworkDiagramModalProps = {
    tasks: TaskProject[]
}

const RADIUS = 28
const COL_WIDTH = 150
const ROW_HEIGHT = 100
const PADDING = 60

const CRITICAL = '#dc2626'
const NORMAL = '#64748b'

type Point = { x: number, y: number }
type Edge = { from: Point, to: Point, critical: boolean, key: string }

export default function NetworkDiagramModal({ tasks }: NetworkDiagramModalProps) {

    const navigate = useNavigate()
    const location = useLocation()
    const show = new URLSearchParams(location.search).get('network') === 'true'
    const close = () => navigate(location.pathname, { replace: true })

    const result = useMemo(() => calculateCPM(tasks), [tasks])

    const diagram = useMemo(() => {
        if (!result.ok) return null
        const { nodes } = result

        // Agrupar por columna; ordenar cada columna según la posición de sus predecesoras
        const maxLevel = Math.max(...nodes.map(n => n.level))
        const columns: CPMNode[][] = Array.from({ length: maxLevel + 1 }, () => [])
        nodes.forEach(n => columns[n.level].push(n))

        const rowOf = new Map<string, number>()
        columns.forEach(col => {
            col.sort((a, b) => avgRow(a) - avgRow(b))
            col.forEach((n, i) => rowOf.set(n.id, i))
        })
        function avgRow(n: CPMNode) {
            if (!n.predecessors.length) return 0
            return n.predecessors.reduce((sum, p) => sum + (rowOf.get(p) ?? 0), 0) / n.predecessors.length
        }

        const maxRows = Math.max(...columns.map(c => c.length))
        const height = PADDING * 2 + (maxRows - 1) * ROW_HEIGHT
        const totalCols = maxLevel + 3 // + Inicio y Fin
        const width = PADDING * 2 + (totalCols - 1) * COL_WIDTH

        const pos = new Map<string, Point>()
        columns.forEach((col, level) => {
            const offset = (maxRows - col.length) * ROW_HEIGHT / 2
            col.forEach((n, i) => pos.set(n.id, {
                x: PADDING + (level + 1) * COL_WIDTH,
                y: PADDING + offset + i * ROW_HEIGHT
            }))
        })
        const start: Point = { x: PADDING, y: height / 2 }
        const end: Point = { x: PADDING + (totalCols - 1) * COL_WIDTH, y: height / 2 }

        const edges: Edge[] = []
        nodes.forEach(n => {
            if (n.predecessors.length === 0) {
                edges.push({ from: start, to: pos.get(n.id)!, critical: n.critical, key: `start-${n.id}` })
            }
            n.successors.forEach(s => {
                const succ = nodes.find(x => x.id === s)!
                edges.push({ from: pos.get(n.id)!, to: pos.get(s)!, critical: isCriticalEdge(n, succ), key: `${n.id}-${s}` })
            })
            if (n.successors.length === 0) {
                edges.push({ from: pos.get(n.id)!, to: end, critical: n.critical && Math.abs(n.ef - result.duration) < EPS, key: `${n.id}-end` })
            }
        })

        return { width, height, pos, start, end, edges }
    }, [result])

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
                                        </div>

                                        <div className="overflow-auto border border-slate-200 rounded-lg bg-slate-50">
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
                                                        />
                                                    )
                                                })}

                                                <TerminalNode point={diagram.start} label="Inicio" />
                                                <TerminalNode point={diagram.end} label="Fin" />

                                                {result.nodes.map(node => {
                                                    const p = diagram.pos.get(node.id)!
                                                    return (
                                                        <g key={node.id}>
                                                            <title>
                                                                {`${node.code} - ${node.name}\nDuración: ${fmt(node.duration)}\nES: ${fmt(node.es)} | EF: ${fmt(node.ef)}\nLS: ${fmt(node.ls)} | LF: ${fmt(node.lf)}\nHolgura: ${fmt(node.slack)}`}
                                                            </title>
                                                            <circle
                                                                cx={p.x} cy={p.y} r={RADIUS}
                                                                fill={node.critical ? '#fee2e2' : '#ffffff'}
                                                                stroke={node.critical ? CRITICAL : NORMAL}
                                                                strokeWidth={node.critical ? 3 : 1.5}
                                                            />
                                                            <text
                                                                x={p.x} y={p.y}
                                                                textAnchor="middle" dominantBaseline="central"
                                                                className="font-black"
                                                                fontSize={node.code.length > 3 ? 12 : 16}
                                                                fill={node.critical ? CRITICAL : '#334155'}
                                                            >
                                                                {node.code}
                                                            </text>
                                                        </g>
                                                    )
                                                })}
                                            </svg>
                                        </div>

                                        <div className="flex gap-6 mt-4 text-sm text-slate-600">
                                            <span className="flex items-center gap-2">
                                                <span className="inline-block w-4 h-4 rounded-full border-2" style={{ borderColor: CRITICAL, background: '#fee2e2' }} />
                                                Tarea crítica (holgura 0)
                                            </span>
                                            <span className="flex items-center gap-2">
                                                <span className="inline-block w-4 h-4 rounded-full border" style={{ borderColor: NORMAL }} />
                                                Tarea con holgura
                                            </span>
                                            <span className="text-slate-400">Pasa el cursor sobre una tarea para ver sus tiempos</span>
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

function TerminalNode({ point, label }: { point: Point, label: string }) {
    return (
        <g>
            <circle cx={point.x} cy={point.y} r={RADIUS} fill="#f1f5f9" stroke={NORMAL} strokeWidth={1.5} strokeDasharray="4 3" />
            <text x={point.x} y={point.y} textAnchor="middle" dominantBaseline="central" fontSize={12} fill={NORMAL}>
                {label}
            </text>
        </g>
    )
}

/** Recorta la línea para que empiece y termine en el borde de los círculos */
function trimLine(from: Point, to: Point) {
    const dx = to.x - from.x
    const dy = to.y - from.y
    const len = Math.hypot(dx, dy) || 1
    const ux = dx / len
    const uy = dy / len
    return {
        x1: from.x + ux * RADIUS,
        y1: from.y + uy * RADIUS,
        x2: to.x - ux * (RADIUS + 2),
        y2: to.y - uy * (RADIUS + 2)
    }
}
