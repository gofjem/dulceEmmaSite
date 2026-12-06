import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { CreateTaskDto, UpdateTaskDto } from './tasks.dto';

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}
  list() { return this.prisma.task.findMany({ orderBy: [{ status: 'asc' }, { dueDate: 'asc' }, { createdAt: 'desc' }] }); }
  create(data: CreateTaskDto) { return this.prisma.task.create({ data: { ...data, dueDate: data.dueDate ? new Date(data.dueDate) : null } }); }
  update(id: string, data: UpdateTaskDto) { return this.prisma.task.update({ where: { id }, data: { ...data, ...(data.dueDate !== undefined ? { dueDate: new Date(data.dueDate) } : {}) } }); }
  remove(id: string) { return this.prisma.task.delete({ where: { id } }); }
}
