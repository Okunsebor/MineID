import { Controller, Post, Body, Get, Param } from '@nestjs/common';
import { IdentityService } from './identity.service';
import { CreateMinerDto } from './dto/create-miner.dto';

@Controller('miner-identities')
export class IdentityController {
  constructor(private readonly identityService: IdentityService) {}

  @Post()
  async register(@Body() dto: CreateMinerDto) {
    return this.identityService.registerMiner(dto);
  }

  @Get()
  async findAll() {
    return this.identityService.getAllMiners();
  }

  @Get('license/:licenseNumber')
  async findByLicenseNumber(@Param('licenseNumber') licenseNumber: string) {
    return this.identityService.getMinerByLicenseNumber(licenseNumber);
  }

  @Get(':id')
  async findById(@Param('id') id: string) {
    return this.identityService.getMinerById(id);
  }

  @Get(':id/validate-license')
  async validateLicense(@Param('id') id: string) {
    return this.identityService.validateLicense(id);
  }
}
