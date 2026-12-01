import { Link, Navigate, useNavigate, useParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { getFullProject } from "@/api/ProjectAPI"
import AddTaskModal from "@/components/tasks/AddTaskModal"
import TaskList from "@/components/tasks/TaskList"
import EditTaskData from "@/components/tasks/EditTaskData"
import TaskModalDetails from "@/components/tasks/TaskModalDetails"
import { useAuth } from "@/hooks/useAuth"
import { isManager } from "@/utils/policies"
import NetworkDiagramModal from "@/components/tasks/NetworkDiagramModal"

export default function ProjectDetailsView() {

    const { data : user, isLoading : authLoading} = useAuth()
    const navigate = useNavigate()

    const params = useParams()
    const projectId = params.projectId!

    const { data, isError, isLoading } = useQuery({
        queryKey: ['project', projectId],
        queryFn: () => getFullProject(projectId),
        retry: false
    }) 

    if(isLoading && authLoading)
        return 'Cargando...'

    if(isError)
        return <Navigate to={'/404'} />

    if (data && user) 
        return (
            <>
                <h1 className=" text-5xl font-black">{data.projectName}</h1>  
                <p className=" text-2xl font-light text-gray-500 mt-5">{data.description}</p>

                <nav className="my-5 flex flex-wrap gap-3">
                    <button type="button"
                        className="bg-slate-700 hover:bg-slate-800 px-10 py-3 text-white text-xl font-bold cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        onClick={() => navigate(location.pathname + '?network=true')}
                        disabled={data.tasks.length === 0}
                    >
                        Diagrama de Red
                    </button>

                {isManager(data.manager, user._id) && (
                    <>
                        <button type="button"
                            className="bg-purple-400 hover:bg-purple-500 px-10 py-3 text-white text-xl font-bold  cursor-pointer transition-colors"
                            onClick={() => navigate(location.pathname + '?newTask=true')}
                        >
                            Agregar Tarea
                        </button>

                        <Link 
                            to={'team'}
                            className="bg-fuchsia-600 hover:bg-fuchsia-700 px-10 py-3 text-white text-xl font-bold cursor-pointer transition-colors"
                        >
                            Colaboradores
                        </Link>
                    </>
                )}
                </nav>
                <TaskList 
                    tasks={data.tasks}
                    managerId={data.manager}
                    userId={user._id}
                />
                <AddTaskModal />
                <NetworkDiagramModal tasks={data.tasks} />
                <EditTaskData />
                <TaskModalDetails />
            </>
        )
}