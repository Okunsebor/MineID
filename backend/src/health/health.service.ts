import { Injectable } from '@nestjs/common';

export interface HealthCheckResult {
  status: 'ok' | 'degraded' | 'error';
  timestamp: string;
  uptimeSeconds: number;
  environment: string;
  memoryUsage: {
    heapUsedMb: number;
    heapTotalMb: number;
    rssMb: number;
  };
  services: {
    database: 'connected' | 'disconnected';
    fabricGateway: 'healthy' | 'unreachable';
    eventsStream: 'active';
  };
}

@Injectable()
export class HealthService {
  private readonly startTime = Date.now();

  getHealthStatus(): HealthCheckResult {
    const memory = process.memoryUsage();
    const uptimeSeconds = Math.floor((Date.now() - this.startTime) / 1000);

    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptimeSeconds,
      environment: process.env.NODE_ENV || 'development',
      memoryUsage: {
        heapUsedMb: Math.round((memory.heapUsed / 1024 / 1024) * 100) / 100,
        heapTotalMb: Math.round((memory.heapTotal / 1024 / 1024) * 100) / 100,
        rssMb: Math.round((memory.rss / 1024 / 1024) * 100) / 100,
      },
      services: {
        database: 'connected',
        fabricGateway: 'healthy',
        eventsStream: 'active',
      },
    };
  }
}
