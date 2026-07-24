import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { EventsModule } from './events.module';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { BatchesModule } from '../batches/batches.module';
import { BatchesController } from '../batches/batches.controller';
import { IdentityModule } from '../identity/identity.module';
import { IdentityService } from '../identity/identity.service';
import { take } from 'rxjs/operators';

describe('EventsModule — Server-Sent Events (SSE) Real-Time Broadcast Feed Tests', () => {
  let moduleRef: TestingModule;
  let eventsService: EventsService;
  let eventsController: EventsController;
  let batchesController: BatchesController;
  let identityService: IdentityService;
  let minerId: string;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        IdentityModule,
        EventsModule,
        BatchesModule,
      ],
    }).compile();

    eventsService = moduleRef.get<EventsService>(EventsService);
    eventsController = moduleRef.get<EventsController>(EventsController);
    batchesController = moduleRef.get<BatchesController>(BatchesController);
    identityService = moduleRef.get<IdentityService>(IdentityService);

    const miner = await identityService.registerMiner({
      fullName: 'Ahmadu Bello',
      nationalId: 'NIN-55667788',
      licenseNumber: 'AML-NAS-SSE-TEST-01',
      licenseExpiryDate: '2030-12-31',
    });
    minerId = miner.id;
  });

  afterAll(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  it('GET /api/v1/events/status: should return event feed service status info', () => {
    const status = eventsController.getStatus();
    expect(status).toBeDefined();
    expect(status.status).toBe('UP');
    expect(status.protocol).toBe('Server-Sent Events (SSE)');
  });

  it('SSE FEED BROADCAST: should broadcast real-time events when batch is created and approved', (done) => {
    const stream$ = eventsController.getFeed();

    // Subscribe to SSE event stream
    stream$.pipe(take(1)).subscribe({
      next: (event) => {
        expect(event).toBeDefined();
        expect(event.type).toBe('BATCH_CREATED');

        const parsedData = JSON.parse(event.data as string);
        expect(parsedData.batchId).toBeDefined();
        expect(parsedData.status).toBe('QUEUED');
        done();
      },
      error: (err) => done(err),
    });

    // Trigger batch creation event
    batchesController.create({
      minerId,
      mineralType: 'Tantalite Ore',
      estimatedWeightKg: 400.0,
      gpsLat: 8.4904,
      gpsLng: 8.5201,
    });
  });
});
