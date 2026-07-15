import api from "@/lib/axios";
import { dashboardProjectSchema, editProjectSchema, projectShema, type Project, type ProjectFormData } from "@/types/index";
import { isAxiosError } from "axios";

export async function createProject(formData : ProjectFormData) {
    try {
        const { data } = await api.post('/projects', formData)
        return data
    } catch (error) {
        if(isAxiosError(error) && error.response){
            throw new Error(error.response.data.error);
        }
    }
}

export async function getProjects(){
    
    try {
        const { data } = await api.get('/projects')
        const response = dashboardProjectSchema.safeParse(data)
        if(response.success)
            return response.data
    } catch (error) {
        if(isAxiosError(error) && error.response){
            throw new Error(error.response.data.error);
        }
    }
}

export async function getProjectById(id : Project['_id']){
    try {
        const { data } = await api.get(`/projects/${id}`)
        const response = editProjectSchema.safeParse(data)
        if(response.success)
            return response.data
    } catch (error) {
        if(isAxiosError(error) && error.response){
            throw new Error(error.response.data.error);
        }
    }
}

export async function getFullProject(id : Project['_id']){
    try {
        const { data } = await api.get(`/projects/${id}`)
        const response = projectShema.safeParse(data)
        if(response.success)
            return response.data
    } catch (error) {
        if(isAxiosError(error) && error.response){
            throw new Error(error.response.data.error);
        }
    }
}

type ProjectAPIupdateType = {
    formData: ProjectFormData,
    projectId: Project['_id']
}

export async function updateProject({formData, projectId} : ProjectAPIupdateType){
    try {
        const { data } = await api.put<string>(`/projects/${projectId}`, formData)
        
        return data
    } catch (error) {
        if(isAxiosError(error) && error.response){
            throw new Error(error.response.data.error);
        }
    }
}

export async function deleteProject(id : Project['_id']){
    try {
        const { data } = await api.delete<string>(`/projects/${id}`)
        
        return data
    } catch (error) {
        if(isAxiosError(error) && error.response){
            throw new Error(error.response.data.error);
        }
    }
}