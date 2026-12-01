import type { Project, TaskProject, TaskStatus, User } from "@/types/index"
import { canEditTask, getBlockingPredecessors, isManager } from "@/utils/policies"
import TaskCard from "./TaskCard"
import { statusTranslations } from "@/locales/es"
import DropTask from "./DropTask"
import { DndContext, type DragEndEvent } from "@dnd-kit/core"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { updateStatusTask } from "@/api/TaskAPI"
import { toast } from "react-toastify"
import { useParams } from "react-router-dom"

type TaskListProps = {
    tasks: TaskProject[]
    managerId: Project['manager']
    userId: User['_id']
}

type GroupedTasks = {
    [key: string]: TaskProject[]
}

const initialStatusGroups : GroupedTasks = {
    pending: [],
    onHold: [],
    inProgress: [],
    underReview: [],
    completed: []
}

const statusStyles : { [key: string] : string } = {
    pending: "border-t-slate-500",
    inProgress: "border-t-red-500",
    onHold: "border-t-blue-500",
    underReview: "border-t-amber-500",
    completed: "border-t-emerald-500"
}

export default function TaskList({tasks, managerId, userId} : TaskListProps) {

    const params = useParams()
    const projectId = params.projectId!

    const groupedTasks = tasks.reduce((acc, task) => {
        let currentGroup = acc[task.status] ? [...acc[task.status]] : [];
        currentGroup = [...currentGroup, task]
        return { ...acc, [task.status]: currentGroup };
    }, initialStatusGroups);

    const queryClient = useQueryClient()
    const { mutate } = useMutation({
        mutationFn: updateStatusTask,
        onError: (error) => {
            toast.error(error.message)
            // Revertir la actualización optimista
            queryClient.invalidateQueries({queryKey: ['project', projectId]})
        },
        onSuccess: (data) => {
            queryClient.invalidateQueries({queryKey: ['project', projectId]})
            toast.success(data)
        }
    })

    const blockedBy = (task : TaskProject) => getBlockingPredecessors(task, tasks)

    const renderCard = (task : TaskProject) => {
        const blocking = task.status === 'pending' ? blockedBy(task) : []
        return (
            <TaskCard
                key={task._id}
                task={task}
                canEdit={canEditTask(managerId, task.assignedTo, userId)}
                canDelete={isManager(managerId, userId)}
                canMove={canEditTask(managerId, task.assignedTo, userId) && task.status !== 'completed' && blocking.length === 0}
                blockedBy={blocking}
            />
        )
    }

    const handleDragEnd = (e : DragEndEvent) => {
        const { over, active } = e

        if(over && over.id){
            const taskId = active.id.toString()
            const task = tasks.find(t => t._id === taskId)
            const status = over.id as TaskStatus
            if(!task || task.status === status) return

            if(!canEditTask(managerId, task.assignedTo, userId)){
                toast.error('Solo el responsable de la tarea puede cambiar su estado')
                return
            }
            if(task.status === 'completed'){
                toast.error('Una tarea completada no puede cambiar de estado')
                return
            }
            const blocking = blockedBy(task)
            if(status !== 'pending' && blocking.length){
                toast.error(`La tarea está bloqueada. Esperando: ${blocking.join(', ')}`)
                return
            }
            mutate({projectId, taskId, status})

            queryClient.setQueryData(['project', projectId], (oldData : Project) => {
                const updatedTasks = oldData.tasks.map(task => {
                    if(task._id === taskId){
                        return {
                            ...task,
                            status
                        }
                    }
                    return task
                })

                return {
                    ...oldData,
                    tasks: updatedTasks
                }
            })
        }
    }

    return (
        <>
            <h2 className="text-5xl font-black my-10">Tareas</h2>

            <div className='flex gap-5 overflow-x-scroll 2xl:overflow-auto pb-32'>
                <DndContext onDragEnd={handleDragEnd}>
                    {Object.entries(groupedTasks).map(([status, tasks]) => (
                        <div key={status} className='min-w-75 2xl:min-w-0 2xl:w-1/5'>
                            <h3 
                                className={`capitalize text-xl font-bold text-slate-600 border border-slate-300 bg-white p-3 border-t-8 ${statusStyles[status]}`}
                            >
                                {statusTranslations[status]}
                            </h3>

                            <DropTask status={status} />

                            {status === 'pending' && tasks.length > 0 ? (() => {
                                const ready = tasks.filter(t => blockedBy(t).length === 0)
                                const blocked = tasks.filter(t => blockedBy(t).length > 0)
                                return (
                                    <>
                                        <p className="mt-5 text-sm font-bold uppercase text-emerald-700">
                                            Listas para iniciar ({ready.length})
                                        </p>
                                        <ul className='mt-3 space-y-5'>
                                            {ready.length === 0
                                                ? <li className="text-gray-500 text-center text-sm">Ninguna por ahora</li>
                                                : ready.map(renderCard)}
                                        </ul>

                                        {blocked.length > 0 && (
                                            <>
                                                <p className="mt-8 text-sm font-bold uppercase text-slate-400">
                                                    Bloqueadas ({blocked.length})
                                                </p>
                                                <ul className='mt-3 space-y-5'>
                                                    {blocked.map(renderCard)}
                                                </ul>
                                            </>
                                        )}
                                    </>
                                )
                            })() : (
                                <ul className='mt-5 space-y-5'>
                                    {tasks.length === 0 ? (
                                        <li className="text-gray-500 text-center pt-3">No Hay tareas</li>
                                    ) : (
                                        tasks.map(renderCard)
                                    )}
                                </ul>
                            )}
                        </div>
                    ))}
                </DndContext>
            </div>
        </>
    )
}
