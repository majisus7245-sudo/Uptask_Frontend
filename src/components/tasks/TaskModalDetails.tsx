import { Fragment } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getTaskById, updateStatusTask } from '@/api/TaskAPI';
import { toast } from 'react-toastify';
import { formatDate } from '@/utils/utils';
import { statusTranslations } from '@/locales/es';
import type { TaskStatus } from '@/types/index';
import NotesPanel from '../notes/NotesPanel';
import { getFullProject } from '@/api/ProjectAPI';
import { useAuth } from '@/hooks/useAuth';
import { canEditTask, getBlockingPredecessors } from '@/utils/policies';

export default function TaskModalDetails() {

    const params = useParams()
    const projectId = params.projectId!
    const navigate = useNavigate()
    const location = useLocation()
    const queryParams = new URLSearchParams(location.search)
    const taskId = queryParams.get('viewTask')!

    const show = taskId ? true : false
    const { data, isError, error } = useQuery({
        queryKey: ['task', taskId],
        queryFn: () => getTaskById({projectId, taskId}),
        enabled: !!taskId,
        retry: false
    })

    const { data: user } = useAuth()
    const { data: project } = useQuery({
        queryKey: ['project', projectId],
        queryFn: () => getFullProject(projectId),
    })

    const queryClient = useQueryClient()
    const { mutate } = useMutation({
        mutationFn: updateStatusTask,
        onError: (error) => {
            toast.error(error.message)
        },
        onSuccess: (data) => {
            queryClient.invalidateQueries({queryKey: ['project', projectId]})
            queryClient.invalidateQueries({queryKey: ['task', taskId]})
            toast.success(data)
        }
    })

    const handleChange = (e : React.ChangeEvent<HTMLSelectElement>) => {
        const status = e.target.value as TaskStatus
        const data = {
            projectId,
            taskId,
            status
        }
        mutate(data)
    }

    if(isError){
        toast.error(error.message, {toastId: 'error'})
        return <Navigate to={`/projects/${projectId}`} />   
    }

    const canEdit = !!data && !!project && !!user && canEditTask(project.manager, data.assignedTo, user._id)
    const isCompleted = data?.status === 'completed'
    const blocking = data && project ? getBlockingPredecessors(data, project.tasks) : []
    const canChangeStatus = canEdit && !isCompleted
    const predecessorCodes = data?.predecessors
        .map(id => project?.tasks.find(t => t._id === id)?.code)
        .filter(Boolean) ?? []

    if(data) return (
        <>
            <Transition appear show={show} as={Fragment}>
                <Dialog as="div" className="relative z-10" onClose={() => navigate(location.pathname, {replace: true})}>
                    <Transition.Child
                        as={Fragment}
                        enter="ease-out duration-300"
                        enterFrom="opacity-0"
                        enterTo="opacity-100"
                        leave="ease-in duration-200"
                        leaveFrom="opacity-100"
                        leaveTo="opacity-0"
                    >
                        <div className="fixed inset-0 bg-black/60" />
                    </Transition.Child>

                    <div className="fixed inset-0 overflow-y-auto">
                        <div className="flex min-h-full items-center justify-center p-4 text-center">
                            <Transition.Child
                                as={Fragment}
                                enter="ease-out duration-300"
                                enterFrom="opacity-0 scale-95"
                                enterTo="opacity-100 scale-100"
                                leave="ease-in duration-200"
                                leaveFrom="opacity-100 scale-100"
                                leaveTo="opacity-0 scale-95"
                            >
                                <Dialog.Panel className="w-full max-w-4xl transform overflow-hidden rounded-2xl bg-white text-left align-middle shadow-xl transition-all p-16">
                                    <p className='text-sm text-slate-400'>Agregada el: {formatDate(data.createdAt)}</p>
                                    <p className='text-sm text-slate-400'>Última actualización: {formatDate(data.updatedAt)}</p>
                                    <Dialog.Title
                                        as="h3"
                                        className="font-black text-4xl text-slate-600 my-5"
                                    > {data.name}
                                    </Dialog.Title>

                                    <p className='text-lg text-slate-500 mb-2 whitespace-pre-line break-words'>Descripción: {data.description}</p>

                                    <div className='grid grid-cols-2 gap-3 my-5 text-slate-600'>
                                        <p><span className='font-bold'>ID:</span> {data.code || '—'}</p>
                                        <p><span className='font-bold'>Duración:</span> {data.duration} {data.duration === 1 ? 'día' : 'días'}</p>
                                        <p>
                                            <span className='font-bold'>Predecesoras:</span>{' '}
                                            {predecessorCodes.length ? predecessorCodes.join(', ') : 'Ninguna (inicia el día 0)'}
                                        </p>
                                        <p>
                                            <span className='font-bold'>Responsable:</span>{' '}
                                            {data.assignedTo
                                                ? data.assignedTo.name
                                                : <span className='text-amber-600'>Pendiente por asignar</span>}
                                        </p>
                                    </div>
                                    
                                    {data.completedBy.length ? (
                                        <>
                                            <p className='font-bold text-2xl text-slate-600 my-5'>Hsitorial de cambios</p>
                                            <ul className=' list-decimal'>
                                                {data.completedBy.map((activityLog) => (
                                                    <li key={activityLog._id}>
                                                        <span className='font-bold text-slate-600'>
                                                            {statusTranslations[activityLog.status]}
                                                        </span>{' '} por: {' '}
                                                        {activityLog.user.name}
                                                    </li>
                                                ))}
                                            </ul>
                                        </>
                                    ) : null}

                                    <div className='my-5 space-y-3'>
                                        <label className='font-bold'>Estado Actual:</label>
                                        <select 
                                            className='w-full p-3 bg-white border border-gray-300 disabled:bg-slate-100 disabled:cursor-not-allowed'
                                            value={data.status}
                                            onChange={handleChange}
                                            disabled={!canChangeStatus}
                                        >
                                            {Object.entries(statusTranslations).map(([key, value]) => (
                                                <option
                                                    value={key}
                                                    key={key}
                                                    disabled={key !== 'pending' && blocking.length > 0}
                                                >{value}</option>
                                            ))}
                                        </select>
                                        {isCompleted ? (
                                            <p className='text-sm text-emerald-700'>Esta tarea ya fue completada y no puede cambiar de estado.</p>
                                        ) : !canEdit ? (
                                            <p className='text-sm text-slate-500'>Solo el responsable de la tarea puede cambiar su estado.</p>
                                        ) : blocking.length > 0 && (
                                            <p className='text-sm text-slate-500'>
                                                🔒 Bloqueada. No puede iniciar hasta que se completen: <span className='font-bold'>{blocking.join(', ')}</span>
                                            </p>
                                        )}
                                    </div>

                                    <NotesPanel 
                                        notes={data.notes}
                                    />
                                </Dialog.Panel>
                            </Transition.Child>
                        </div>
                    </div>
                </Dialog>
            </Transition>
        </>
    )
}