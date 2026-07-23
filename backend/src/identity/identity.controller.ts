import { Controller, Post, Body, Get, Param, BadRequestException } from '@nestjs/common';
import { IdentityService } from './identity.service';
import { CreateMinerDto } from './dto/create-miner.dto';

@Controller('miner-identities')
export class IdentityController {
  constructor(private readonly identityService: IdentityService) {}

  @Post()
  async register(@Body() dto: CreateMinerDto) {
    return this.identityService.registerMiner(dto);
  }

  @Get(':id/validate-license')
  async validateLicense(@Param('id') id: string) {
    return this.identityService.validateLicense(id);
  }
}
