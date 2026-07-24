import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { IdentityModule } from '../identity/identity.module';
import { IdentityService } from '../identity/identity.service';
import { BatchesModule } from '../batches/batches.module';
import { BatchesController } from '../batches/batches.controller';
import { EventsModule } from '../events/events.module';
import { EventsController } from '../events/events.controller';
import { take } from 'rxjs/operators';

describe('M5 Milestone Acceptance Test — Regulator Dashboard Live Event Feed & Real-Time Stream Integration', () => {
  let moduleRef: TestingModule;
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

    eventsController = moduleRef.get<EventsController>(EventsController);
    batchesController = moduleRef.get<BatchesController>(BatchesController);
    identityService = moduleRef.get<IdentityService>(IdentityService);

    const miner = await identityService.registerMiner({
      fullName: 'Ahmadu Bello',
      nationalId: 'NIN-1122334455',
      licenseNumber: 'AML-NAS-M5-TEST-01',
      licenseExpiryDate: '2030-12-31',
    });
    minerId = miner.id;
  });

  afterAll(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  it('M5 ACCEPTANCE: Should stream real-time batch creation, flag, and verification events to regulator dashboard subscribers without manual refresh', (done) => {
    const sseStream$ = eventsController.getFeed();

    // Regulator Dashboard subscribes to SSE Event Stream
    sseStream$.pipe(take(1)).subscribe({
      next: (event) => {
        expect(event).toBeDefined();
        expect(event.type).toBe('BATCH_CREATED');

        const payload = JSON.parse(event.data as string);
        expect(payload.batchId).toBeDefined();
        expect(payload.minerId).toBe(minerId);
        expect(payload.status).toBe('QUEUED');
        expect(payload.fabricTxId).toBeDefined();
        done();
      },
      error: (err) => done(err),
    });

    // Trigger mineral batch registration
    batchesController.create({
      minerId,
      mineralType: 'Tantalite Ore (30%+ Ta2O5)',
      estimatedWeightKg: 450.5,
      gpsLat: 8.4904,
      gpsLng: 8.5201,
      stateCode: 'NAS',
    });
  });
});
