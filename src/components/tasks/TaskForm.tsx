import type { FieldErrors, UseFormRegister } from "react-hook-form"
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import type { Task, TaskFormData } from "@/types/index";
import { getFullProject } from "@/api/ProjectAPI";
import { getProjectTeam } from "@/api/TeamAPI";
import ErrorMessage from "../ErrorMessage";
import { useAuth } from "@/hooks/useAuth";

type TaskFormProps = {
    errors: FieldErrors<TaskFormData>
    register: UseFormRegister<TaskFormData>
    currentTaskId?: Task['_id']
    canAssign?: boolean
}

export default function TaskForm({errors, register, currentTaskId, canAssign = true} : TaskFormProps) {

    const params = useParams()
    const projectId = params.projectId!

    const { data: project } = useQuery({
        queryKey: ['project', projectId],
        queryFn: () => getFullProject(projectId),
    })

    const { data: team } = useQuery({
        queryKey: ['projectTeam', projectId],
        queryFn: () => getProjectTeam(projectId),
    })

    const { data: user } = useAuth()

    const otherTasks = project?.tasks.filter(task => task._id !== currentTaskId) ?? []

    return (
        <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="flex flex-col gap-5">
                    <label
                        className="font-normal text-2xl"
                        htmlFor="code"
                    >ID de la tarea</label>
                    <input
                        id="code"
                        type="text"
                        placeholder="Ej. A, B, T1"
                        className="w-full p-3 border-gray-300 border uppercase"
                        {...register("code", {
                            required: "El ID de la tarea es obligatorio",
                            maxLength: { value: 10, message: "Máximo 10 caracteres" }
                        })}
                    />
                    {errors.code && (
                        <ErrorMessage>{errors.code.message}</ErrorMessage>
                    )}
                </div>

                <div className="flex flex-col gap-5">
                    <label
                        className="font-normal text-2xl"
                        htmlFor="duration"
                    >Duración (días)</label>
                    <input
                        id="duration"
                        type="number"
                        min={0.001}
                        step="any"
                        placeholder="Ej. 0.5, 1, 3"
                        className="w-full p-3 border-gray-300 border"
                        {...register("duration", {
                            required: "La duración es obligatoria",
                            valueAsNumber: true,
                            validate: value => (Number.isFinite(value) && value > 0) || "La duración debe ser mayor a 0"
                        })}
                    />
                    {errors.duration && (
                        <ErrorMessage>{errors.duration.message}</ErrorMessage>
                    )}
                </div>
            </div>

            <div className="flex flex-col gap-5">
                <label
                    className="font-normal text-2xl"
                    htmlFor="name"
                >Nombre de la tarea</label>
                <input
                    id="name"
                    type="text"
                    placeholder="Nombre de la tarea"
                    className="w-full p-3  border-gray-300 border"
                    {...register("name", {
                        required: "El nombre de la tarea es obligatorio",
                    })}
                />
                {errors.name && (
                    <ErrorMessage>{errors.name.message}</ErrorMessage>
                )}
            </div>

            <div className="flex flex-col gap-5">
                <label
                    className="font-normal text-2xl"
                    htmlFor="description"
                >Descripción de la tarea</label>
                <textarea
                    id="description"
                    placeholder="Descripción de la tarea"
                    className="w-full p-3  border-gray-300 border"
                    {...register("description", {
                        required: "La descripción de la tarea es obligatoria"
                    })}
                />
                {errors.description && (
                    <ErrorMessage>{errors.description.message}</ErrorMessage>
                )}
            </div>

            <div className="flex flex-col gap-3">
                <p className="font-normal text-2xl">Tareas predecesoras</p>
                {otherTasks.length === 0 ? (
                    <p className="text-slate-500">
                        No hay otras tareas. Esta tarea iniciará desde el día 0.
                    </p>
                ) : (
                    <>
                        <p className="text-sm text-slate-500">
                            Si no seleccionas ninguna, la tarea inicia desde el día 0.
                        </p>
                        <div className="flex flex-wrap gap-3">
                            {otherTasks.map(task => (
                                <label
                                    key={task._id}
                                    className="flex items-center gap-2 border border-gray-300 px-3 py-2 cursor-pointer has-checked:border-fuchsia-600 has-checked:bg-fuchsia-50"
                                >
                                    <input
                                        type="checkbox"
                                        value={task._id}
                                        className="accent-fuchsia-600"
                                        {...register("predecessors")}
                                    />
                                    <span className="font-bold">{task.code || '?'}</span>
                                    <span className="text-slate-500 text-sm">{task.name}</span>
                                </label>
                            ))}
                        </div>
                    </>
                )}
            </div>

            <div className="flex flex-col gap-5">
                <label
                    className="font-normal text-2xl"
                    htmlFor="assignedTo"
                >Responsable</label>
                <select
                    id="assignedTo"
                    className="w-full p-3 bg-white border-gray-300 border disabled:bg-slate-100"
                    disabled={!canAssign}
                    {...register("assignedTo")}
                >
                    <option value="">Pendiente por asignar</option>
                    {project && (
                        <option value={project.manager}>
                            {user?._id === project.manager
                                ? `${user.name} (${user.email}) - Project Manager`
                                : 'Project Manager'}
                        </option>
                    )}
                    {team?.map(member => (
                        <option key={member._id} value={member._id}>
                            {member.name} ({member.email})
                        </option>
                    ))}
                </select>
                {!canAssign && (
                    <p className="text-sm text-slate-500">Solo el manager del proyecto puede cambiar el responsable.</p>
                )}
            </div>
        </>
    )
}
