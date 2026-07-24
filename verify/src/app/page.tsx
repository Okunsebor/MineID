import React from 'react';
import './globals.css';

export const metadata = {
  title: 'MineID — Public Mineral Export Verification',
  description: 'Official Hyperledger Fabric on-chain verification certificate for solid mineral export batches from Nasarawa State, Nigeria.',
};

export default function VerifyHomePage() {
  const defaultBatchId = 'MN-NAS-2026-000482';

  return (
    <div className="min-h-screen bg-[#F7F5F0] flex flex-col justify-center items-center p-4">
      {/* SPARSE LAYOUT (DESIGN.md Requirement): Mineral type, weight, origin, chain-of-custody, status badge, certification details. NOTHING ELSE. No login, no navigation. */}
      <div className="max-w-md w-full bg-white rounded-lg border border-[#E3E1D9] shadow-sm p-6 space-y-5">
        
        {/* Brand Header */}
        <div className="border-b border-[#E3E1D9] pb-4 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-[#1B4332]">MineID Export Certificate</h1>
            <p className="text-xs text-[#6B6B6B] font-mono">Federal Republic of Nigeria</p>
          </div>

          {/* Status Badge Component: Pill-shaped, color-coded, ALWAYS paired with text per DESIGN.md */}
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-white bg-[#2D6A4F]">
            ● VERIFIED &amp; CERTIFIED
          </span>
        </div>

        {/* 1. Mineral Type and Certified Net Weight */}
        <div className="bg-[#F7F5F0] p-4 rounded border border-[#E3E1D9] grid grid-cols-2 gap-4">
          <div>
            <span className="text-[11px] text-[#6B6B6B] uppercase font-medium block">Mineral Commodity</span>
            <span className="text-base font-bold text-[#1C1C1C]">Tantalite Ore (30%+ Ta2O5)</span>
          </div>
          <div>
            <span className="text-[11px] text-[#6B6B6B] uppercase font-medium block">Certified Net Weight</span>
            <span className="text-base font-mono font-bold text-[#C08A2E]">450.500 kg</span>
          </div>
        </div>

        {/* 2. Origin & Chain-of-Custody Provenance Summary */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold text-[#1C1C1C] uppercase tracking-wider">Chain-of-Custody Provenance</h3>
          
          <div className="space-y-1.5 border-l-2 border-[#1B4332] pl-3 text-xs font-mono text-[#1C1C1C]">
            <div>
              <span className="font-semibold text-[#1B4332]">Batch ID:</span> {defaultBatchId}
            </div>
            <div>
              <span className="font-semibold text-[#1B4332]">Origin State:</span> Nasarawa State, Nigeria (LGA: Kokona)
            </div>
            <div>
              <span className="font-semibold text-[#1B4332]">Buying Centre:</span> Keffi Central Mineral Depot (BC-NAS-01)
            </div>
            <div>
              <span className="font-semibold text-[#1B4332]">Miner License Ref:</span> AML-NAS-2026-88
            </div>
          </div>
        </div>

        {/* 3. Certification & Fabric Ledger Proof Details */}
        <div className="bg-gray-50 p-3.5 rounded border border-[#E3E1D9] space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="text-[#6B6B6B] font-medium uppercase">Certificate No</span>
            <span className="font-mono font-bold text-[#1B4332]">CERT-NG-NAS-2026-000482</span>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] text-[#6B6B6B] uppercase font-medium block">Hyperledger Fabric Immutable Block Proof</span>
            <div className="font-mono text-[11px] text-gray-700 bg-white p-2 border rounded break-all">
              TxID: tx_fabric_approve_mn_nas_2026_000482_anchor
            </div>
          </div>

          <p className="text-[10px] text-[#6B6B6B] pt-1">
            Verified via MineTech UniPod &amp; Nasarawa State University Keffi Permissioned Ledger Gateway.
          </p>
        </div>

      </div>
    </div>
  );
}
