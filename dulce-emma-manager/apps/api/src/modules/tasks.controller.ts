import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from './auth/auth.guard';
import { CreateTaskDto, UpdateTaskDto } from './tasks.dto';
import { TasksService } from './tasks.service';

@Controller('tasks')
@UseGuards(AuthGuard)
export class TasksController {
  constructor(private readonly tasks: TasksService) {}
  @Get() list() { return this.tasks.list(); }
  @Post() create(@Body() body: CreateTaskDto) { return this.tasks.create(body); }
  @Patch(':id') update(@Param('id') id: string, @Body() body: UpdateTaskDto) { return this.tasks.update(id, body); }
  @Delete(':id') remove(@Param('id') id: string) { return this.tasks.remove(id); }
}
