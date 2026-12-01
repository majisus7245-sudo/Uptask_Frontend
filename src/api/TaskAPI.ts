import { isAxiosError } from "axios";
import api from "@/lib/axios";
import { type TaskFormData, type Project, type Task, taskSchema } from "@/types/index";

/** Adapta los datos del formulario al formato que espera la API */
const toPayload = (formData: TaskFormData) => ({
    ...formData,
    code: formData.code.trim().toUpperCase(),
    duration: Number(formData.duration),
    // react-hook-form devuelve string/false cuando solo hay un checkbox
    predecessors: Array.isArray(formData.predecessors)
        ? formData.predecessors
        : (typeof formData.predecessors === 'string' && formData.predecessors ? [formData.predecessors] : []),
    assignedTo: formData.assignedTo || null
})

type TaskAPI = {
    formData: TaskFormData
    projectId: Project['_id']
    taskId: Task['_id']
    status: Task['status']
}

export async function createTask({formData, projectId} : Pick<TaskAPI, 'formData' | 'projectId'>){
    try {
        const url = `/projects/${projectId}/task`
        const { data } = await api.post<string>(url, toPayload(formData))

        return data
    } catch (error) {
        if(isAxiosError(error) && error.response){
            throw new Error(error.response.data.error ?? error.response.data.errors)
        }
    }
}

export async function getTaskById({projectId, taskId} : Pick<TaskAPI, 'projectId' | 'taskId'>){
    try {
        const url = `/projects/${projectId}/task/${taskId}`
        const { data } = await api(url)
        const response = taskSchema.safeParse(data)
        if(response.success)
            return response.data
    } catch (error) {
        if(isAxiosError(error) && error.response){
            throw new Error(error.response.data.error ?? error.response.data.errors)
        }
    }
}

export async function updateTask({projectId, taskId, formData} : Pick<TaskAPI, 'projectId' | 'taskId' | 'formData'>){
    try {
        const url = `/projects/${projectId}/task/${taskId}`
        const { data } = await api.put<string>(url, toPayload(formData))
        
        return data
    } catch (error) {
        if(isAxiosError(error) && error.response){
            throw new Error(error.response.data.error ?? error.response.data.errors)
        }
    }
}

export async function deleteTask({projectId, taskId} : Pick<TaskAPI, 'projectId' | 'taskId'>){
    try {
        const url = `/projects/${projectId}/task/${taskId}`
        const { data } = await api.delete<string>(url)
        
        return data
    } catch (error) {
        if(isAxiosError(error) && error.response){
            throw new Error(error.response.data.error ?? error.response.data.errors)
        }
    }
}

export async function updateStatusTask({projectId, taskId, status} : Pick<TaskAPI, 'projectId' | 'taskId' | 'status'>){
    try {
        const url = `/projects/${projectId}/task/${taskId}/status`
        const { data } = await api.post<string>(url, {status})
        return data
    } catch (error) {
        if(isAxiosError(error) && error.response){
            throw new Error(error.response.data.error ?? error.response.data.errors)
        }
    }
}