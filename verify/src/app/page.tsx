import React from 'react';
import './globals.css';

export const metadata = {
  title: 'MineID — Public Mineral Export Verification',
  description: 'Official Hyperledger Fabric on-chain verification certificate for solid mineral export batches from Nasarawa State, Nigeria.',
};

export default function VerifyPage() {
  return (
    <div className="min-h-screen bg-surface flex flex-col justify-center items-center p-4">
      <div className="max-w-xl w-full bg-white rounded-lg border border-divider shadow-md p-6 space-y-6">
        {/* Brand Header */}
        <div className="border-b border-divider pb-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-mine-green-900">MineID Official Export Certificate</h1>
            <p className="text-xs text-gray-500 font-mono">Federal Republic of Nigeria | Solid Minerals Sector</p>
          </div>
          <span className="inline-flex items-center gap-1 px-3 py-1 bg-[#E8F5E9] text-[#2E7D32] border border-[#2E7D32] rounded-full text-xs font-semibold">
            ✓ On-Chain Verified
          </span>
        </div>

        {/* 1. Mineral Type and Weight */}
        <div className="bg-surface p-4 rounded border border-divider grid grid-cols-2 gap-4">
          <div>
            <span className="text-xs text-gray-500 uppercase font-medium block">Mineral Commodity</span>
            <span className="text-lg font-bold text-ink">Tantalite Ore (30%+ Ta2O5)</span>
          </div>
          <div>
            <span className="text-xs text-gray-500 uppercase font-medium block">Certified Net Weight</span>
            <span className="text-lg font-mono font-bold text-ochre-500">448.000 kg</span>
          </div>
        </div>

        {/* 2. Origin & Chain-of-Custody Summary */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-ink uppercase tracking-wider">Chain of Custody Provenance</h3>
          
          <div className="space-y-2 border-l-2 border-mine-green-900 pl-4 text-xs font-mono">
            <div>
              <span className="font-semibold text-mine-green-900">Batch ID:</span> MN-NAS-2026-000482
            </div>
            <div>
              <span className="font-semibold text-mine-green-900">State of Origin:</span> Nasarawa State, Nigeria (LGA: Kokona)
            </div>
            <div>
              <span className="font-semibold text-mine-green-900">Buying Centre:</span> Keffi Central Mineral Depot (BC-NAS-01)
            </div>
            <div>
              <span className="font-semibold text-mine-green-900">Verification Date:</span> 2026-07-23 10:15:00 UTC
            </div>
          </div>
        </div>

        {/* 3. Ledger Proof Details */}
        <div className="bg-gray-50 p-4 rounded border border-divider space-y-2">
          <span className="text-xs text-gray-500 uppercase font-medium block">Hyperledger Fabric Immutable Proof</span>
          <div className="font-mono text-xs text-gray-700 bg-white p-2 border rounded break-all">
            TxID: tx_approve_1774263000000
          </div>
          <p className="text-[11px] text-gray-500">
            This digital certificate confirms that the mineral batch metadata matches the tamper-evident hash stored on the MineID permissioned ledger.
          </p>
        </div>

        {/* Footer info */}
        <div className="text-center text-[11px] text-gray-400 border-t border-divider pt-4">
          Verified via MineTech UniPod & Nasarawa State University Keffi Traceability Gateway.
        </div>
      </div>
    </div>
  );
}
