import { z } from 'zod'

/**Auth y Users */
const authSchema = z.object({
    name: z.string(),
    email: z.string(),
    current_password: z.string(),
    password: z.string(),
    password_confirmation: z.string(),
    token: z.string()
})

type Auth = z.infer<typeof authSchema>
export type UserLoginForm = Pick<Auth, 'email' | 'password'>
export type UserRegistrationForm = Pick<Auth, 'name' | 'email' | 'password' | 'password_confirmation'>
export type RequestConfirmationCodeForm = Pick<Auth, 'email'>
export type ForgotPasswordForm = Pick<Auth, 'email'>
export type NewPasswordForm = Pick<Auth, 'password' | 'password_confirmation'>
export type UpdateCurrentUserPasswordForm = Pick<Auth, 'password' | 'password_confirmation' | 'current_password'>
export type CheckPasswordForm = Pick<Auth, 'password'>

/**User */
export const userSchema = authSchema.pick({
    name: true,
    email: true
}).extend({
    _id: z.string()
})

export type User = z.infer<typeof userSchema>
export type UserProfileForm = Pick<User, 'name' | 'email'>

export type ConfirmToken = Pick<Auth, 'token'>

/**Notes */
const notesSchema = z.object({
    _id: z.string(),
    content: z.string(),
    createdBy: userSchema,
    task: z.string(),
    createdAt: z.string()
})

export type Note = z.infer<typeof notesSchema>
export type NoteFormData = Pick<Note, 'content'>

/**TASKS */
export const taskStatusSchema = z.enum(["pending", "onHold", "inProgress", "underReview", "completed"])
export type TaskStatus = z.infer<typeof taskStatusSchema>

export const taskSchema = z.object({
    _id: z.string(),
    code: z.string().default(''),
    duration: z.number().default(1),
    predecessors: z.array(z.string()).default([]),
    assignedTo: userSchema.nullable().default(null),
    name: z.string(),
    description: z.string(),
    project: z.string(),
    status: taskStatusSchema,
    createdAt: z.string(),
    updatedAt: z.string(),
    notes: z.array(notesSchema.extend({
        createdBy: userSchema
    })),
    completedBy: z.array(z.object({
        _id: z.string(),
        user: userSchema,
        status: taskStatusSchema
    }))
})

export const taskProjectSchema = taskSchema.pick({
    _id: true,
    code: true,
    duration: true,
    predecessors: true,
    assignedTo: true,
    name: true,
    description: true,
    status: true
})

export type Task = z.infer<typeof taskSchema>
export type TaskFormData = Pick<Task, 'name' | 'description' | 'code' | 'duration' | 'predecessors'> & {
    assignedTo: string // '' = pendiente por asignar
}
export type TaskProject = z.infer<typeof taskProjectSchema>

/** Projects */
export const projectShema = z.object({
    _id: z.string(),
    projectName: z.string(),
    clientName: z.string(),
    description: z.string(),
    manager: z.string(),
    tasks: z.array(taskProjectSchema),
    team: z.array(z.string())
})

export const dashboardProjectSchema = z.array(
    projectShema.pick({
        _id: true,
        clientName: true,
        projectName: true,
        description: true,
        manager: true
    })
)

export const editProjectSchema = projectShema.pick({
    projectName: true,
    clientName: true,
    description: true,
})

export type Project = z.infer<typeof projectShema>
export type ProjectFormData = Pick<Project, 'clientName' | 'projectName' | 'description'>

/** Team */
export const teamMemberSchema = userSchema.pick({
    name: true,
    email: true,
    _id: true
})

export const teamMembersSchema = z.array(teamMemberSchema)
export type TeamMember = z.infer<typeof teamMemberSchema>
export type TeamMemberForm = Pick<TeamMember, 'email'>