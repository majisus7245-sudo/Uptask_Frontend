import type { Project, Task, TaskProject, TeamMember } from "../types";

/** IDs (code) de las predecesoras que aún no están completadas */
export const getBlockingPredecessors = (task : Pick<Task, 'predecessors'>, tasks : TaskProject[]) =>
    task.predecessors
        .map(id => tasks.find(t => t._id === id))
        .filter((t): t is TaskProject => !!t && t.status !== 'completed')
        .map(t => t.code || '?')

export const isManager = (managerId : Project['manager'], userId : TeamMember['_id']) => managerId === userId

/** Solo el manager o el responsable asignado pueden modificar una tarea */
export const canEditTask = (
    managerId : Project['manager'],
    assignedTo : Task['assignedTo'],
    userId : TeamMember['_id']
) => isManager(managerId, userId) || assignedTo?._id === userId
