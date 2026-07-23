import { Controller, Post, Get, Body, Param, Query } from '@nestjs/common';
import { BatchesService } from './batches.service';
import { CreateBatchDto } from './dto/create-batch.dto';
import { ActionBatchDto } from './dto/approve-batch.dto';

@Controller('mineral-batches')
export class BatchesController {
  constructor(private readonly batchesService: BatchesService) {}

  @Post()
  async create(@Body() dto: CreateBatchDto) {
    return this.batchesService.createBatch(dto);
  }

  @Get()
  async findAll(@Query('status') status?: string) {
    return this.batchesService.getAllBatches(status);
  }

  @Get(':batchId')
  async findOne(@Param('batchId') batchId: string) {
    return this.batchesService.getBatchByBatchId(batchId);
  }

  @Post(':batchId/approve')
  async approve(@Param('batchId') batchId: string, @Body() dto: ActionBatchDto) {
    return this.batchesService.approveBatch(batchId, dto);
  }

  @Post(':batchId/flag')
  async flag(@Param('batchId') batchId: string, @Body() dto: ActionBatchDto) {
    return this.batchesService.flagBatch(batchId, dto);
  }

  @Post(':batchId/reject')
  async reject(@Param('batchId') batchId: string, @Body() dto: ActionBatchDto) {
    return this.batchesService.rejectBatch(batchId, dto);
  }
}
