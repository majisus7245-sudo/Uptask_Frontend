import type { TaskProject, TaskStatus } from "@/types/index"

export type CPMNode = {
    id: string
    code: string
    name: string
    status: TaskStatus // estado actual de la tarea
    duration: number
    predecessors: string[]
    successors: string[]
    es: number // inicio más temprano
    ef: number // fin más temprano
    ls: number // inicio más tardío
    lf: number // fin más tardío
    slack: number // holgura
    critical: boolean
    level: number // columna en el diagrama
}

/** Tolerancia para comparar duraciones con decimales */
export const EPS = 1e-9

/** Redondea para mostrar (evita 0.30000000000000004) */
export const fmt = (n: number) => Number(n.toFixed(3))

export type CPMResult =
    | { ok: true, nodes: CPMNode[], duration: number, criticalPaths: string[][] }
    | { ok: false, error: string }

/** Método de la Ruta Crítica (CPM) sobre las tareas de un proyecto */
export function calculateCPM(tasks: TaskProject[]): CPMResult {
    if (tasks.length === 0) return { ok: false, error: 'El proyecto no tiene tareas' }

    const nodes = new Map<string, CPMNode>()
    tasks.forEach(task => nodes.set(task._id, {
        id: task._id,
        code: task.code || '?',
        name: task.name,
        status: task.status,
        duration: task.duration,
        // Ignorar predecesoras que ya no existen
        predecessors: task.predecessors.filter(p => p !== task._id && tasks.some(t => t._id === p)),
        successors: [],
        es: 0, ef: 0, ls: 0, lf: 0, slack: 0, critical: false, level: 0
    }))
    nodes.forEach(node => node.predecessors.forEach(p => nodes.get(p)!.successors.push(node.id)))

    // Orden topológico (Kahn)
    const inDegree = new Map([...nodes.values()].map(n => [n.id, n.predecessors.length]))
    const queue = [...nodes.values()].filter(n => n.predecessors.length === 0).map(n => n.id)
    const order: CPMNode[] = []
    while (queue.length) {
        const node = nodes.get(queue.shift()!)!
        order.push(node)
        node.successors.forEach(s => {
            inDegree.set(s, inDegree.get(s)! - 1)
            if (inDegree.get(s) === 0) queue.push(s)
        })
    }
    if (order.length !== nodes.size) {
        return { ok: false, error: 'Las tareas tienen dependencias circulares, revisa las predecesoras' }
    }

    // Pasada hacia adelante
    order.forEach(node => {
        const preds = node.predecessors.map(p => nodes.get(p)!)
        node.es = preds.length ? Math.max(...preds.map(p => p.ef)) : 0
        node.ef = node.es + node.duration
        node.level = preds.length ? Math.max(...preds.map(p => p.level)) + 1 : 0
    })
    const duration = Math.max(...order.map(n => n.ef))

    // Pasada hacia atrás
    ;[...order].reverse().forEach(node => {
        const succs = node.successors.map(s => nodes.get(s)!)
        node.lf = succs.length ? Math.min(...succs.map(s => s.ls)) : duration
        node.ls = node.lf - node.duration
        node.slack = node.ls - node.es
        node.critical = Math.abs(node.slack) < EPS
    })

    // Rutas críticas (máximo 10 para no saturar)
    const criticalPaths: string[][] = []
    const walk = (node: CPMNode, path: string[]) => {
        if (criticalPaths.length >= 10) return
        const next = node.successors.map(s => nodes.get(s)!).filter(s => isCriticalEdge(node, s))
        if (next.length === 0) {
            if (Math.abs(node.ef - duration) < EPS) criticalPaths.push([...path, node.code])
            return
        }
        next.forEach(s => walk(s, [...path, node.code]))
    }
    order.filter(n => n.critical && n.predecessors.length === 0).forEach(n => walk(n, []))

    return { ok: true, nodes: order, duration, criticalPaths }
}

export const isCriticalEdge = (from: CPMNode, to: CPMNode) =>
    from.critical && to.critical && Math.abs(from.ef - to.es) < EPS
