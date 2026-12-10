import { deleteTask } from "@/api/TaskAPI"
import type { TaskProject } from "@/types/index"
import { Menu, Transition } from "@headlessui/react"
import { EllipsisVerticalIcon, LockClosedIcon } from "@heroicons/react/20/solid"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useNavigate, useParams } from "react-router-dom"
import { toast } from "react-toastify"
import { Fragment } from "react/jsx-runtime"
import { useDraggable } from '@dnd-kit/core'

type TaskCardProps = {
    task: TaskProject
    canEdit: boolean
    canDelete: boolean
    canMove: boolean
    blockedBy: string[]
}

export default function TaskCard({task, canEdit, canDelete, canMove, blockedBy} : TaskCardProps) {

    const isBlocked = blockedBy.length > 0
    const { attributes, listeners, setNodeRef, transform } = useDraggable({
        id: task._id,
        disabled: !canMove
    })
    const navigate = useNavigate()
    const params = useParams()
    const projectId = params.projectId!

    const queryClient = useQueryClient()
    const { mutate } = useMutation({
        mutationFn: deleteTask,
        onError: (error) => {
            toast.error(error.message)
        },
        onSuccess: (data) => {
            queryClient.invalidateQueries({queryKey: ['project', projectId]})
            toast.success(data)
        }
    })
    
    const style = transform ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
        padding: "1.25rem",
        backgroundColor: '#FFF',
        width: '300px',
        display: 'flex',
        borderWidth: '1px',
        borderColor: 'rgb(203 213 225)'
    } : undefined

  return (
    <li className={`p-5 border flex justify-between gap-3 ${isBlocked ? 'bg-slate-100 border-slate-200 opacity-75' : 'bg-white border-slate-300'}`}>
        <div 
            {...listeners}
            {...attributes}
            ref={setNodeRef}
            style={style}
            className=" min-w-0 flex flex-col gap-y-4"
        >
            <div className="flex items-center gap-2">
                <span className="bg-fuchsia-600 text-white text-xs font-black px-2 py-1 rounded">
                    {task.code || '?'}
                </span>
                <span className="text-xs text-slate-500">{task.duration} {task.duration === 1 ? 'día' : 'días'}</span>
            </div>
            {isBlocked && (
                <p className="flex items-center gap-1 text-xs font-bold text-slate-500">
                    <LockClosedIcon className="h-4 w-4" />
                    Esperando: {blockedBy.join(', ')}
                </p>
            )}
            <p className={`text-xl font-bold text-slate-600 text-left ${canMove ? 'cursor-grab' : 'cursor-default'}`}>
                {task.name}
            </p>
            {/* En el tablero solo 3 líneas; la descripción completa se ve al abrir la tarea */}
            <p className="text-slate-500 line-clamp-3 break-words">{task.description}</p>
            <p className="text-sm">
                <span className="font-bold text-slate-600">Responsable: </span>
                {task.assignedTo
                    ? <span className="text-slate-600">{task.assignedTo.name}</span>
                    : <span className="text-amber-600">Pendiente por asignar</span>}
            </p>
        </div>
        <div className="flex shrink-0 gap-x-6">
            <Menu as="div" className="relative flex-none">
                <Menu.Button className="-m-2.5 block p-2.5 text-gray-500 hover:text-gray-900">
                    <span className="sr-only">opciones</span>
                    <EllipsisVerticalIcon className="h-9 w-9" aria-hidden="true" />
                </Menu.Button>
                <Transition as={Fragment} enter="transition ease-out duration-100" enterFrom="transform opacity-0 scale-95"
                    enterTo="transform opacity-100 scale-100" leave="transition ease-in duration-75"
                    leaveFrom="transform opacity-100 scale-100" leaveTo="transform opacity-0 scale-95">
                    <Menu.Items
                      anchor="bottom end"
                      className="z-10 w-56 rounded-md bg-white py-2 shadow-lg ring-1 ring-gray-900/5 focus:outline-none"
                    >
                        <Menu.Item>
                            <button 
                                type='button' 
                                className='block px-3 py-1 text-sm leading-6 text-gray-900'
                                onClick={() => navigate(location.pathname + `?viewTask=${task._id}`)}
                            >
                                Ver Tarea
                            </button>
                        </Menu.Item>
                        {canEdit && (
                                <Menu.Item>
                                    <button 
                                        type='button' 
                                        className='block px-3 py-1 text-sm leading-6 text-gray-900'
                                        onClick={() => navigate(location.pathname + `?editTask=${task._id}`)}
                                    >
                                        Editar Tarea
                                    </button>
                                </Menu.Item>
                        )}
                        {canDelete && (
                                <Menu.Item>
                                    <button 
                                        type='button' 
                                        className='block px-3 py-1 text-sm leading-6 text-red-500'
                                        onClick={() => mutate({projectId, taskId: task._id})}
                                    >
                                        Eliminar Tarea
                                    </button>
                                </Menu.Item>
                        )}
                        
                    </Menu.Items>
                </Transition>
            </Menu>
        </div>


    </li>
  )
}
