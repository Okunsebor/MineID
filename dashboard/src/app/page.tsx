'use client';

import React, { useState, useMemo } from 'react';
import { StatusBadge } from '../components/StatusBadge';
import { BatchDetailModal, BatchItem } from '../components/BatchDetailModal';

// Live initial dataset (in production populated from API query hook)
const INITIAL_BATCHES: BatchItem[] = [
  {
    id: 'b1',
    batchId: 'MN-NAS-2026-000482',
    minerId: 'miner_001',
    mineralType: 'Tantalite',
    estimatedWeightKg: 450.5,
    verifiedWeightKg: 448.0,
    gpsLat: 8.4904,
    gpsLng: 8.5201,
    status: 'VERIFIED',
    fabricTxId: 'tx_approve_1774263000000',
    createdAt: '2026-07-23T10:15:00Z',
  },
  {
    id: 'b2',
    batchId: 'MN-NAS-2026-000483',
    minerId: 'miner_002',
    mineralType: 'Lithium (Spodumene)',
    estimatedWeightKg: 1250.0,
    gpsLat: 8.5321,
    gpsLng: 8.5872,
    status: 'FLAGGED',
    flagReason: 'Rule Flag: Estimated weight exceeds artisanal threshold (> 1000kg)',
    fabricTxId: 'tx_registerbatch_1774263150000',
    createdAt: '2026-07-23T11:20:00Z',
  },
  {
    id: 'b3',
    batchId: 'MN-NAS-2026-000484',
    minerId: 'miner_003',
    mineralType: 'Cassiterite (Tin)',
    estimatedWeightKg: 320.0,
    gpsLat: 8.4112,
    gpsLng: 8.4930,
    status: 'QUEUED',
    fabricTxId: 'tx_registerbatch_1774263400000',
    createdAt: '2026-07-23T12:05:00Z',
  },
  {
    id: 'b4',
    batchId: 'MN-NAS-2026-000485',
    minerId: 'miner_004',
    mineralType: 'Lead/Zinc Ore',
    estimatedWeightKg: 600.0,
    gpsLat: 8.4500,
    gpsLng: 8.5100,
    status: 'REJECTED',
    flagReason: 'Rejected at Buying Centre: Expired artisanal mining license',
    fabricTxId: 'tx_reject_1774263800000',
    createdAt: '2026-07-23T12:45:00Z',
  },
];

export default function DashboardPage() {
  const [batches] = useState<BatchItem[]>(INITIAL_BATCHES);
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // ONLY store selected record ID in state per user rule
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);

  // Derive filtered live list with useMemo per user rule
  const filteredBatches = useMemo(() => {
    return batches.filter((item) => {
      const matchesStatus =
        selectedStatus === 'ALL' || item.status.toUpperCase() === selectedStatus.toUpperCase();
      const matchesQuery =
        item.batchId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.mineralType.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesStatus && matchesQuery;
    });
  }, [batches, selectedStatus, searchQuery]);

  // Derive analytics counts with useMemo per user rule
  const stats = useMemo(() => {
    return {
      total: batches.length,
      verified: batches.filter((b) => b.status === 'VERIFIED').length,
      flagged: batches.filter((b) => b.status === 'FLAGGED').length,
      rejected: batches.filter((b) => b.status === 'REJECTED').length,
      queued: batches.filter((b) => b.status === 'QUEUED').length,
    };
  }, [batches]);

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="bg-white p-4 rounded-lg border border-divider shadow-sm">
          <span className="text-xs text-ink-muted uppercase font-medium">Total Registered</span>
          <p className="text-2xl font-mono font-bold text-ink mt-1">{stats.total}</p>
        </div>
        <div className="bg-white p-4 rounded-lg border border-divider shadow-sm">
          <span className="text-xs text-ink-muted uppercase font-medium">Verified On-Chain</span>
          <p className="text-2xl font-mono font-bold text-status-verified mt-1">{stats.verified}</p>
        </div>
        <div className="bg-white p-4 rounded-lg border border-divider shadow-sm">
          <span className="text-xs text-ink-muted uppercase font-medium">Under Flag Review</span>
          <p className="text-2xl font-mono font-bold text-status-flagged mt-1">{stats.flagged}</p>
        </div>
        <div className="bg-white p-4 rounded-lg border border-divider shadow-sm">
          <span className="text-xs text-ink-muted uppercase font-medium">Rejected</span>
          <p className="text-2xl font-mono font-bold text-status-rejected mt-1">{stats.rejected}</p>
        </div>
        <div className="bg-white p-4 rounded-lg border border-divider shadow-sm">
          <span className="text-xs text-ink-muted uppercase font-medium">Queued (Field Sync)</span>
          <p className="text-2xl font-mono font-bold text-blue-600 mt-1">{stats.queued}</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-lg border border-divider shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {['ALL', 'VERIFIED', 'FLAGGED', 'REJECTED', 'QUEUED'].map((st) => (
            <button
              key={st}
              onClick={() => setSelectedStatus(st)}
              className={`px-3 py-1.5 rounded text-xs font-semibold transition ${
                selectedStatus === st
                  ? 'bg-mine-green-900 text-white'
                  : 'bg-surface text-ink-muted hover:bg-gray-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="w-72">
          <input
            type="text"
            placeholder="Search Batch ID or Mineral..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-3 py-1.5 text-xs font-mono border border-divider rounded bg-surface focus:outline-none focus:border-mine-green-900"
          />
        </div>
      </div>

      {/* Live Table */}
      <div className="bg-white rounded-lg border border-divider shadow-sm overflow-hidden">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-surface border-b border-divider text-xs uppercase font-semibold text-ink-muted">
              <th className="p-4">Batch ID</th>
              <th className="p-4">Mineral Type</th>
              <th className="p-4">Est. Weight (kg)</th>
              <th className="p-4">Status</th>
              <th className="p-4">GPS Coordinates</th>
              <th className="p-4">Timestamp</th>
              <th className="p-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-divider">
            {filteredBatches.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-ink-muted text-sm">
                  No mineral batches match the current filter criteria.
                </td>
              </tr>
            ) : (
              filteredBatches.map((batch) => (
                <tr key={batch.id} className="hover:bg-gray-50 transition">
                  <td className="p-4 font-mono font-semibold text-ochre-500">{batch.batchId}</td>
                  <td className="p-4 font-medium text-ink">{batch.mineralType}</td>
                  <td className="p-4 font-mono text-ink">{batch.estimatedWeightKg}</td>
                  <td className="p-4">
                    <StatusBadge status={batch.status} />
                  </td>
                  <td className="p-4 font-mono text-xs text-ink-muted">
                    {batch.gpsLat.toFixed(4)}, {batch.gpsLng.toFixed(4)}
                  </td>
                  <td className="p-4 text-xs text-ink-muted">
                    {new Date(batch.createdAt).toLocaleTimeString()}
                  </td>
                  <td className="p-4 text-right">
                    <button
                      onClick={() => setSelectedBatchId(batch.batchId)}
                      className="px-3 py-1 bg-surface hover:bg-divider border border-divider text-xs font-medium text-mine-green-900 rounded"
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal - passes ONLY ID to derive live state per user rule */}
      <BatchDetailModal
        selectedBatchId={selectedBatchId}
        batchesList={batches}
        onClose={() => setSelectedBatchId(null)}
      />
    </div>
  );
}
