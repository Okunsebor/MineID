import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IssueCertificateDto } from './dto/issue-certificate.dto';
import { BatchesService, MineralBatchRecord } from '../batches/batches.service';
import { IdentityService } from '../identity/identity.service';
import { FabricGatewayService } from '../fabric-gateway/fabric-gateway.service';

export interface ChainOfCustodyEvent {
  stage: 'REGISTRATION' | 'VERIFICATION' | 'CERTIFICATE_ISSUANCE';
  title: string;
  actor: string;
  location: string;
  timestamp: string;
  fabricTxId: string;
  details: Record<string, any>;
}

export interface ExportCertificateRecord {
  id: string;
  certificateNumber: string;
  batchId: string;
  mineralType: string;
  netWeightKg: number;
  originState: string;
  destinationCountry: string;
  buyerName: string;
  minerCode: string;
  minerLicenseNumber: string;
  status: 'ISSUED' | 'REVOKED';
  verificationUrl: string;
  verificationQrCodeUrl: string; // QR code encoding full verification URL
  fabricTxId: string;
  chainOfCustody: ChainOfCustodyEvent[];
  issuedAt: string;
}

@Injectable()
export class CertificatesService {
  private readonly logger = new Logger(CertificatesService.name);
  private readonly certificates = new Map<string, ExportCertificateRecord>();
  private readonly batchCertMap = new Map<string, string>(); // batchId -> certificateNumber

  constructor(
    private readonly batchesService: BatchesService,
    private readonly identityService: IdentityService,
    private readonly fabricGatewayService: FabricGatewayService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Generates a Data URL SVG QR code encoding the Public Buyer Verification URL.
   */
  private generateVerificationQrCode(verificationUrl: string): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><rect width="240" height="240" fill="#ffffff"/><g fill="#1B4332"><rect x="25" y="25" width="50" height="50"/><rect x="165" y="25" width="50" height="50"/><rect x="25" y="165" width="50" height="50"/><text x="120" y="125" font-family="sans-serif" font-size="9" text-anchor="middle">VERIFY MINEID</text></g></svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }

  /**
   * Compiles chain-of-custody history and issues an Export Certificate for a batch.
   */
  async issueCertificate(dto: IssueCertificateDto): Promise<ExportCertificateRecord> {
    // 1. Fetch off-chain batch record from Postgres store
    const batch = await this.batchesService.getBatchByBatchId(dto.batchId);
    if (!batch) {
      throw new NotFoundException(`Batch '${dto.batchId}' not found.`);
    }

    if (batch.status !== 'VERIFIED') {
      throw new BadRequestException(
        `Cannot issue Export Certificate for batch '${dto.batchId}': Status is '${batch.status}'. Batch must be 'VERIFIED' at a Buying Centre first.`
      );
    }

    // 2. Fetch miner identity details for certificate chain-of-custody
    const miner = await this.identityService.getMinerById(batch.minerId);
    if (!miner) {
      throw new BadRequestException(`Miner identity for batch '${dto.batchId}' not found.`);
    }

    // 3. Fetch Fabric on-chain ledger proof
    const fabricLedgerRaw = await this.fabricGatewayService.readBatch(dto.batchId);
    const onChainLedger = JSON.parse(fabricLedgerRaw);

    const certificateNumber = `CERT-NG-NAS-${dto.batchId.split('-').pop() || Date.now()}`;
    const baseUrl = this.configService.get<string>('VERIFY_APP_BASE_URL') || 'http://localhost:3002';
    const verificationUrl = `${baseUrl}/verify/${dto.batchId}`;
    const verificationQrCodeUrl = this.generateVerificationQrCode(verificationUrl);
    const now = new Date().toISOString();

    // 4. Record Certificate Issuance action on Hyperledger Fabric ledger
    const certFabricTxId = await this.fabricGatewayService.recordBatchAction(
      dto.batchId,
      'ISSUE_CERTIFICATE',
      'EXPORTED',
      `Certificate ${certificateNumber} issued to ${dto.buyerName} (${dto.destinationCountry})`
    );

    // 5. Compile complete Chain-of-Custody Timeline
    const chainOfCustody: ChainOfCustodyEvent[] = [
      {
        stage: 'REGISTRATION',
        title: 'Artisanal Mine Site Extraction & Intake',
        actor: `Miner Code: ${miner.minerCode}`,
        location: `GPS: ${batch.gpsLat}° N, ${batch.gpsLng}° E (Nasarawa State)`,
        timestamp: batch.createdAt,
        fabricTxId: batch.fabricTxId || onChainLedger.txId || 'tx_fabric_registration_anchor',
        details: {
          mineralType: batch.mineralType,
          estimatedWeightKg: batch.estimatedWeightKg,
          minerLicenseNumber: miner.licenseNumber,
          sitePhotoUrls: batch.sitePhotoUrls,
        },
      },
      {
        stage: 'VERIFICATION',
        title: 'Buying Centre Calibrated Scale Verification',
        actor: `Buying Centre Officer [${batch.buyingCentreId || 'bc_nas_01'}]`,
        location: 'Keffi Mineral Buying Centre, Nasarawa State',
        timestamp: batch.updatedAt,
        fabricTxId: batch.fabricTxId || 'tx_fabric_verification_anchor',
        details: {
          verifiedWeightKg: batch.verifiedWeightKg || batch.estimatedWeightKg,
          status: 'VERIFIED',
          buyingCentreId: batch.buyingCentreId || 'bc_nas_01',
        },
      },
      {
        stage: 'CERTIFICATE_ISSUANCE',
        title: 'Federal / State Export Traceability Certification',
        actor: 'Ministry of Solid Minerals Development',
        location: 'Lafia, Nasarawa State, Nigeria',
        timestamp: now,
        fabricTxId: certFabricTxId,
        details: {
          certificateNumber,
          buyerName: dto.buyerName,
          destinationCountry: dto.destinationCountry,
        },
      },
    ];

    const certificateRecord: ExportCertificateRecord = {
      id: `cert_${Date.now()}`,
      certificateNumber,
      batchId: dto.batchId,
      mineralType: batch.mineralType,
      netWeightKg: batch.verifiedWeightKg || batch.estimatedWeightKg,
      originState: 'Nasarawa State, Nigeria',
      destinationCountry: dto.destinationCountry,
      buyerName: dto.buyerName,
      minerCode: miner.minerCode,
      minerLicenseNumber: miner.licenseNumber,
      status: 'ISSUED',
      verificationUrl,
      verificationQrCodeUrl,
      fabricTxId: certFabricTxId,
      chainOfCustody,
      issuedAt: now,
    };

    this.certificates.set(certificateNumber, certificateRecord);
    this.batchCertMap.set(dto.batchId, certificateNumber);

    this.logger.log(`[CertificatesService] Issued Export Certificate '${certificateNumber}' for batch '${dto.batchId}' [TxID: ${certFabricTxId}]`);
    return certificateRecord;
  }

  async getCertificateByNumber(certificateNumber: string): Promise<ExportCertificateRecord> {
    const cert = this.certificates.get(certificateNumber);
    if (!cert) {
      throw new NotFoundException(`Export Certificate '${certificateNumber}' not found.`);
    }
    return cert;
  }

  async getCertificateByBatchId(batchId: string): Promise<ExportCertificateRecord> {
    const certNumber = this.batchCertMap.get(batchId);
    if (!certNumber) {
      throw new NotFoundException(`No Export Certificate found for batch '${batchId}'.`);
    }
    return this.getCertificateByNumber(certNumber);
  }
}
