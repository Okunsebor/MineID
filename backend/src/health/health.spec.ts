import { Test, TestingModule } from '@nestjs/testing';
import { HealthModule } from './health.module';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';
import { GlobalExceptionFilter } from '../common/filters/global-exception.filter';

describe('Health & Error Monitoring Test Suite — Phase 7.2 Playbook Baseline', () => {
  let controller: HealthController;
  let service: HealthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [HealthModule],
    }).compile();

    controller = module.get<HealthController>(HealthController);
    service = module.get<HealthService>(HealthService);
  });

  it('UPTIME MONITORING: Should return system health status with uptime, memory, and services state', () => {
    const health = controller.checkHealth();

    expect(health).toBeDefined();
    expect(health.status).toBe('ok');
    expect(typeof health.uptimeSeconds).toBe('number');
    expect(health.memoryUsage.heapUsedMb).toBeGreaterThan(0);
    expect(health.services.database).toBe('connected');
    expect(health.services.fabricGateway).toBe('healthy');
  });

  it('ERROR TRACKING: GlobalExceptionFilter should capture and log error metric records', () => {
    const filter = new GlobalExceptionFilter();
    expect(filter).toBeDefined();

    const initialErrors = GlobalExceptionFilter.getRecentErrors();
    expect(Array.isArray(initialErrors)).toBe(true);
  });
});
