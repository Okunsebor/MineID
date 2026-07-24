'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { StatusBadge } from '../components/StatusBadge';
import { BatchDetailModal, BatchItem } from '../components/BatchDetailModal';

// Initial dataset fallback
const INITIAL_BATCHES: BatchItem[] = [
  {
    id: 'b1',
    batchId: 'MN-NAS-2026-000482',
    minerId: 'miner_001',
    mineralType: 'Tantalite Ore (30%+ Ta2O5)',
    estimatedWeightKg: 450.5,
    verifiedWeightKg: 452.0,
    gpsLat: 8.4904,
    gpsLng: 8.5201,
    status: 'VERIFIED',
    fabricTxId: 'tx_fabric_approve_mn_nas_2026_000482_anchor',
    createdAt: '2026-07-24T05:15:00Z',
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
    fabricTxId: 'tx_fabric_mn_nas_2026_000483_anchor',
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
    fabricTxId: 'tx_fabric_mn_nas_2026_000484_anchor',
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
    fabricTxId: 'tx_fabric_reject_mn_nas_2026_000485_anchor',
    createdAt: '2026-07-22T09:45:00Z',
  },
  {
    id: 'b5',
    batchId: 'MN-NAS-2026-000486',
    minerId: 'miner_005',
    mineralType: 'Columbite Ore',
    estimatedWeightKg: 380.0,
    verifiedWeightKg: 380.0,
    gpsLat: 8.4900,
    gpsLng: 8.5250,
    status: 'EXPORTED',
    fabricTxId: 'tx_fabric_issue_certificate_mn_nas_2026_000486_anchor',
    createdAt: '2026-07-20T14:10:00Z',
  },
];

type SortField = 'batchId' | 'mineralType' | 'estimatedWeightKg' | 'status' | 'createdAt';
type SortOrder = 'asc' | 'desc';
type DateRangeOption = 'ALL_TIME' | 'TODAY' | 'LAST_7_DAYS' | 'LAST_30_DAYS';

export default function RegulatorDashboardPage() {
  const [batches, setBatches] = useState<BatchItem[]>(INITIAL_BATCHES);
  
  // Filter & Sort state controls
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [dateRange, setDateRange] = useState<DateRangeOption>('ALL_TIME');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortField, setSortField] = useState<SortField>('createdAt');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  // Network & Stream Status State (ARCHITECTURE.md Rule: Explicit error surfacing)
  const [streamConnected, setStreamConnected] = useState<boolean>(true);
  const [streamError, setStreamError] = useState<string | null>(null);

  // ONLY store selected record ID in state per global engineering rule
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);

  // Wire dashboard table view to backend Server-Sent Events (SSE) live feed endpoint (READ-ONLY)
  const connectSSE = useCallback(() => {
    const sseUrl = 'http://localhost:3000/api/v1/events/feed';
    let eventSource: EventSource | null = null;

    try {
      eventSource = new EventSource(sseUrl);
      setStreamError(null);

      eventSource.onopen = () => {
        setStreamConnected(true);
        setStreamError(null);
      };

      const handleEvent = (e: MessageEvent) => {
        try {
          const payload = JSON.parse(e.data);
          if (payload && payload.batchId) {
            setBatches((prevBatches) => {
              const existingIndex = prevBatches.findIndex((b) => b.batchId === payload.batchId);
              if (existingIndex >= 0) {
                // Update existing record with live status & fabricTxId
                const updated = [...prevBatches];
                updated[existingIndex] = {
                  ...updated[existingIndex],
                  status: payload.status || updated[existingIndex].status,
                  verifiedWeightKg: payload.weightKg || updated[existingIndex].verifiedWeightKg,
                  fabricTxId: payload.fabricTxId || updated[existingIndex].fabricTxId,
                  flagReason: payload.flagReason || updated[existingIndex].flagReason,
                };
                return updated;
              } else {
                // Prepend newly created batch to live stream table
                const newRecord: BatchItem = {
                  id: `b_${Date.now()}`,
                  batchId: payload.batchId,
                  minerId: payload.minerId || 'miner_sync',
                  mineralType: payload.mineralType || 'Mineral Commodity',
                  estimatedWeightKg: payload.weightKg || 100,
                  gpsLat: 8.4904,
                  gpsLng: 8.5201,
                  status: payload.status || 'QUEUED',
                  flagReason: payload.flagReason,
                  fabricTxId: payload.fabricTxId,
                  createdAt: payload.timestamp || new Date().toISOString(),
                };
                return [newRecord, ...prevBatches];
              }
            });
          }
        } catch (err) {
          console.error('[Dashboard SSE] Error parsing live event:', err);
        }
      };

      eventSource.onmessage = handleEvent;
      eventSource.addEventListener('BATCH_CREATED', handleEvent);
      eventSource.addEventListener('BATCH_VERIFIED', handleEvent);
      eventSource.addEventListener('BATCH_FLAGGED', handleEvent);
      eventSource.addEventListener('BATCH_REJECTED', handleEvent);
      eventSource.addEventListener('CERTIFICATE_ISSUED', handleEvent);

      eventSource.onerror = (err) => {
        setStreamConnected(false);
        setStreamError('Live Fabric event stream disconnected. Real-time updates paused.');
      };
    } catch (err: any) {
      setStreamConnected(false);
      setStreamError(`SSE Stream Error: ${err?.message || 'Connection failed'}`);
    }

    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, []);

  useEffect(() => {
    const cleanup = connectSSE();
    return cleanup;
  }, [connectSSE]);

  // Toggle sort field / order
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  // Derive filtered and sorted dataset via useMemo per global engineering rule
  const filteredAndSortedBatches = useMemo(() => {
    const now = new Date();
    
    return batches
      .filter((item) => {
        // Status Filter
        const matchesStatus =
          selectedStatus === 'ALL' || item.status.toUpperCase() === selectedStatus.toUpperCase();

        // Search Query Filter
        const matchesQuery =
          item.batchId.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.mineralType.toLowerCase().includes(searchQuery.toLowerCase());

        // Date Range Filter
        let matchesDate = true;
        const itemDate = new Date(item.createdAt);
        if (dateRange === 'TODAY') {
          matchesDate = itemDate.toDateString() === now.toDateString();
        } else if (dateRange === 'LAST_7_DAYS') {
          const diffTime = Math.abs(now.getTime() - itemDate.getTime());
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          matchesDate = diffDays <= 7;
        } else if (dateRange === 'LAST_30_DAYS') {
          const diffTime = Math.abs(now.getTime() - itemDate.getTime());
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          matchesDate = diffDays <= 30;
        }

        return matchesStatus && matchesQuery && matchesDate;
      })
      .sort((a, b) => {
        let valA: any = a[sortField];
        let valB: any = b[sortField];

        if (sortField === 'createdAt') {
          valA = new Date(valA).getTime();
          valB = new Date(valB).getTime();
        } else if (typeof valA === 'string') {
          valA = valA.toLowerCase();
          valB = valB.toLowerCase();
        }

        if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
        if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });
  }, [batches, selectedStatus, searchQuery, dateRange, sortField, sortOrder]);

  // Derive analytics summary stats via useMemo per global engineering rule
  const stats = useMemo(() => {
    return {
      total: batches.length,
      verified: batches.filter((b) => b.status === 'VERIFIED').length,
      flagged: batches.filter((b) => b.status === 'FLAGGED').length,
      rejected: batches.filter((b) => b.status === 'REJECTED').length,
      exported: batches.filter((b) => b.status === 'EXPORTED').length,
    };
  }, [batches]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E3E1D9] pb-4">
        <div>
          <h1 className="text-xl font-bold text-[#1B4332]">Regulator Live Traceability Dashboard</h1>
          <p className="text-xs text-[#6B6B6B]">Ministry of Solid Minerals Development | Nasarawa State Command</p>
        </div>

        {/* Live SSE Feed Status Indicator */}
        <div className="flex items-center gap-2">
          {streamConnected ? (
            <div className="flex items-center gap-2 bg-[#E8F5E9] px-3 py-1.5 rounded-full border border-[#2E7D32]">
              <span className="w-2 h-2 rounded-full bg-[#2E7D32] animate-pulse" />
              <span className="text-xs font-mono font-semibold text-[#2E7D32]">Live Fabric Stream (Connected)</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-[#FFEBEE] px-3 py-1.5 rounded-full border border-[#B3261E]">
              <span className="w-2 h-2 rounded-full bg-[#B3261E]" />
              <span className="text-xs font-mono font-semibold text-[#B3261E]">Stream Offline</span>
              <button
                onClick={connectSSE}
                className="px-2 py-0.5 bg-[#B3261E] text-white text-[10px] font-bold rounded hover:bg-red-800 transition ml-1"
              >
                Reconnect
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Explicit Network Connection Error Banner (ARCHITECTURE.md Non-Negotiable: Never fail silently) */}
      {streamError && (
        <div className="bg-[#FFF8E1] border-l-4 border-[#C77C00] p-3.5 rounded shadow-sm flex items-center justify-between gap-3 text-xs text-[#C77C00]">
          <div>
            <strong className="font-semibold">Network Disconnection Warning:</strong> {streamError}
          </div>
          <button
            onClick={connectSSE}
            className="px-3 py-1 bg-[#C77C00] text-white font-semibold rounded hover:bg-amber-700 transition"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* Overview Analytics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-white p-3.5 rounded-lg border border-[#E3E1D9] shadow-sm">
          <span className="text-[11px] text-[#6B6B6B] uppercase font-medium">Total Registered</span>
          <p className="text-xl font-mono font-bold text-[#1C1C1C] mt-0.5">{stats.total}</p>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-[#E3E1D9] shadow-sm">
          <span className="text-[11px] text-[#6B6B6B] uppercase font-medium">Verified On-Chain</span>
          <p className="text-xl font-mono font-bold text-[#2E7D32] mt-0.5">{stats.verified}</p>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-[#E3E1D9] shadow-sm">
          <span className="text-[11px] text-[#6B6B6B] uppercase font-medium">Rule Flagged</span>
          <p className="text-xl font-mono font-bold text-[#C77C00] mt-0.5">{stats.flagged}</p>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-[#E3E1D9] shadow-sm">
          <span className="text-[11px] text-[#6B6B6B] uppercase font-medium">Rejected</span>
          <p className="text-xl font-mono font-bold text-[#B3261E] mt-0.5">{stats.rejected}</p>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-[#E3E1D9] shadow-sm">
          <span className="text-[11px] text-[#6B6B6B] uppercase font-medium">Export Certified</span>
          <p className="text-xl font-mono font-bold text-purple-700 mt-0.5">{stats.exported}</p>
        </div>
      </div>

      {/* Filter and Controls Toolbar */}
      <div className="bg-white p-3.5 rounded-lg border border-[#E3E1D9] shadow-sm flex flex-wrap items-center justify-between gap-3">
        
        {/* Status Filter Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          {['ALL', 'VERIFIED', 'FLAGGED', 'REJECTED', 'QUEUED', 'EXPORTED'].map((st) => (
            <button
              key={st}
              onClick={() => setSelectedStatus(st)}
              className={`px-2.5 py-1 rounded text-xs font-semibold transition ${
                selectedStatus === st
                  ? 'bg-[#1B4332] text-white'
                  : 'bg-[#F7F5F0] text-[#6B6B6B] hover:bg-gray-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {/* Date Range & Search Controls */}
        <div className="flex items-center gap-2.5">
          {/* Date Range Dropdown */}
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as DateRangeOption)}
            className="px-2.5 py-1.5 text-xs border border-[#E3E1D9] rounded bg-[#F7F5F0] text-[#1C1C1C] focus:outline-none focus:border-[#1B4332]"
          >
            <option value="ALL_TIME">Date: All Time</option>
            <option value="TODAY">Date: Today</option>
            <option value="LAST_7_DAYS">Date: Last 7 Days</option>
            <option value="LAST_30_DAYS">Date: Last 30 Days</option>
          </select>

          {/* Search Input */}
          <input
            type="text"
            placeholder="Search Batch ID or Mineral..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-64 px-3 py-1.5 text-xs font-mono border border-[#E3E1D9] rounded bg-[#F7F5F0] text-[#1C1C1C] focus:outline-none focus:border-[#1B4332]"
          />
        </div>
      </div>

      {/* DENSE SORTABLE BATCH TABLE (DESIGN.md Requirement) */}
      <div className="bg-white rounded-lg border border-[#E3E1D9] shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#F7F5F0] border-b border-[#E3E1D9] text-[11px] uppercase font-semibold text-[#6B6B6B] select-none">
              <th className="py-2.5 px-3 cursor-pointer hover:text-[#1B4332]" onClick={() => handleSort('batchId')}>
                Batch ID {sortField === 'batchId' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
              </th>
              <th className="py-2.5 px-3 cursor-pointer hover:text-[#1B4332]" onClick={() => handleSort('mineralType')}>
                Mineral Commodity {sortField === 'mineralType' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
              </th>
              <th className="py-2.5 px-3 cursor-pointer hover:text-[#1B4332]" onClick={() => handleSort('estimatedWeightKg')}>
                Est. / Verified Weight {sortField === 'estimatedWeightKg' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
              </th>
              <th className="py-2.5 px-3 cursor-pointer hover:text-[#1B4332]" onClick={() => handleSort('status')}>
                Status {sortField === 'status' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
              </th>
              <th className="py-2.5 px-3">GPS Coordinates</th>
              <th className="py-2.5 px-3">Fabric Ledger Tx</th>
              <th className="py-2.5 px-3 cursor-pointer hover:text-[#1B4332]" onClick={() => handleSort('createdAt')}>
                Registered Date {sortField === 'createdAt' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
              </th>
              <th className="py-2.5 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E3E1D9]">
            {filteredAndSortedBatches.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 px-4 text-center text-[#6B6B6B] text-xs">
                  No mineral batches match the current status, date, or search filters.
                </td>
              </tr>
            ) : (
              filteredAndSortedBatches.map((batch) => (
                <tr key={batch.id} className="hover:bg-gray-50 transition py-2">
                  <td className="py-2 px-3 font-mono font-semibold text-[#C08A2E]">{batch.batchId}</td>
                  <td className="py-2 px-3 font-medium text-[#1C1C1C]">{batch.mineralType}</td>
                  <td className="py-2 px-3 font-mono text-[#1C1C1C]">
                    {batch.verifiedWeightKg ? `${batch.verifiedWeightKg} kg (Verified)` : `${batch.estimatedWeightKg} kg (Est)`}
                  </td>
                  <td className="py-2 px-3">
                    <StatusBadge status={batch.status} />
                  </td>
                  <td className="py-2 px-3 font-mono text-[11px] text-[#6B6B6B]">
                    {batch.gpsLat.toFixed(4)}° N, {batch.gpsLng.toFixed(4)}° E
                  </td>
                  <td className="py-2 px-3 font-mono text-[10px] truncate max-w-[160px]">
                    {batch.fabricTxId ? (
                      <span className="text-[#2D6A4F]">{batch.fabricTxId}</span>
                    ) : (
                      /* Surfacing Fabric write failure state explicitly per ARCHITECTURE.md */
                      <span className="text-[#B3261E] font-semibold">Fabric Write Failed</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-[#6B6B6B]">
                    {new Date(batch.createdAt).toLocaleDateString()} {new Date(batch.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <button
                      onClick={() => setSelectedBatchId(batch.batchId)}
                      className="px-2.5 py-1 bg-[#F7F5F0] hover:bg-gray-200 border border-[#E3E1D9] text-[11px] font-medium text-[#1B4332] rounded"
                    >
                      Audit Details
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal — Passes ONLY record ID to derive live state at render time per user rule */}
      <BatchDetailModal
        selectedBatchId={selectedBatchId}
        batchesList={batches}
        onClose={() => setSelectedBatchId(null)}
      />
    </div>
  );
}
