import React, { useMemo } from 'react';
import { StatusBadge } from './StatusBadge';

export interface BatchItem {
  id: string;
  batchId: string;
  minerId: string;
  mineralType: string;
  estimatedWeightKg: number;
  verifiedWeightKg?: number;
  gpsLat: number;
  gpsLng: number;
  status: string;
  flagReason?: string;
  fabricTxId?: string;
  createdAt: string;
}

interface BatchDetailModalProps {
  selectedBatchId: string | null; // ONLY ID in state per user engineering rules
  batchesList: BatchItem[];       // Live data array
  onClose: () => void;
}

export const BatchDetailModal: React.FC<BatchDetailModalProps> = ({
  selectedBatchId,
  batchesList,
  onClose,
}) => {
  // Derive live object at render time per User Rule
  const activeRecord = useMemo(() => {
    if (!selectedBatchId) return null;
    return batchesList.find((b) => b.batchId === selectedBatchId) || null;
  }, [selectedBatchId, batchesList]);

  if (!selectedBatchId || !activeRecord) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full p-6 border border-divider">
        <div className="flex items-center justify-between border-b border-divider pb-4 mb-4">
          <div>
            <h2 className="text-xl font-bold text-ink">Batch Details</h2>
            <p className="font-mono text-sm text-ochre-500 font-medium">{activeRecord.batchId}</p>
          </div>
          <StatusBadge status={activeRecord.status} />
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-surface p-3 rounded border border-divider">
            <span className="text-xs text-ink-muted block uppercase tracking-wider font-medium">Mineral Type</span>
            <span className="text-base font-semibold text-ink">{activeRecord.mineralType}</span>
          </div>

          <div className="bg-surface p-3 rounded border border-divider">
            <span className="text-xs text-ink-muted block uppercase tracking-wider font-medium">Weight (Est / Verified)</span>
            <span className="text-base font-mono font-semibold text-ink">
              {activeRecord.estimatedWeightKg} kg / {activeRecord.verifiedWeightKg ? `${activeRecord.verifiedWeightKg} kg` : 'Unverified'}
            </span>
          </div>

          <div className="bg-surface p-3 rounded border border-divider">
            <span className="text-xs text-ink-muted block uppercase tracking-wider font-medium">GPS Location</span>
            <span className="text-sm font-mono text-ink">
              {activeRecord.gpsLat.toFixed(4)}, {activeRecord.gpsLng.toFixed(4)}
            </span>
          </div>

          <div className="bg-surface p-3 rounded border border-divider">
            <span className="text-xs text-ink-muted block uppercase tracking-wider font-medium">Registered Date</span>
            <span className="text-sm text-ink">{new Date(activeRecord.createdAt).toLocaleString()}</span>
          </div>
        </div>

        {activeRecord.flagReason && (
          <div className="bg-[#FFF8E1] border border-[#C77C00] text-[#C77C00] p-4 rounded mb-6 text-sm">
            <strong>Rule-Based Anomaly Flag:</strong> {activeRecord.flagReason}
          </div>
        )}

        <div className="bg-gray-50 p-4 rounded border border-divider mb-6">
          <span className="text-xs text-ink-muted uppercase font-medium block mb-1">Hyperledger Fabric Immutable Proof (TxID)</span>
          <span className="font-mono text-xs text-mine-green-900 break-all bg-white p-2 block border rounded">
            {activeRecord.fabricTxId || 'Pending ledger anchoring...'}
          </span>
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t border-divider">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-mine-green-900 hover:bg-mine-green-700 text-white text-sm font-medium rounded transition"
          >
            Close Detail
          </button>
        </div>
      </div>
    </div>
  );
};
