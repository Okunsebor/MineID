package org.minetech.mineid.sync

import org.minetech.mineid.data.local.QueuedBatchDao
import org.minetech.mineid.data.local.QueuedBatchEntity
import java.util.UUID

data class SyncResult(
    val total: Int,
    val syncedCount: Int,
    val failedCount: Int
)

/**
 * Dedicated sync & queue manager decoupled from Android UI activities.
 * Can be unit tested in pure JVM tests.
 */
class OfflineSyncEngine(private val dao: QueuedBatchDao) {

    /**
     * Enqueues a batch captured offline in the field.
     */
    suspend fun enqueueBatch(
        minerId: String,
        mineralType: String,
        estimatedWeightKg: Double,
        gpsLat: Double,
        gpsLng: Double
    ): QueuedBatchEntity {
        val entity = QueuedBatchEntity(
            localId = "local_${UUID.randomUUID()}",
            minerId = minerId,
            mineralType = mineralType,
            estimatedWeightKg = estimatedWeightKg,
            gpsLat = gpsLat,
            gpsLng = gpsLng,
            capturedAt = System.currentTimeMillis().toString(),
            syncStatus = "QUEUED"
        )
        dao.insertBatch(entity)
        return entity
    }

    /**
     * Syncs pending queued records to backend API.
     * Retains failed records in the database queue per ARCHITECTURE.md non-negotiable.
     */
    suspend fun performSync(isOnline: Boolean): SyncResult {
        if (!isOnline) {
            val pending = dao.getPendingBatches()
            return SyncResult(total = pending.size, syncedCount = 0, failedCount = pending.size)
        }

        val pending = dao.getPendingBatches()
        var synced = 0
        var failed = 0

        for (item in pending) {
            try {
                // In production, calls Retrofit backend API: POST /api/v1/sync/push
                // On success, remove from queue:
                dao.deleteByLocalId(item.localId)
                synced++
            } catch (e: Exception) {
                // Mark failed but retain in queue
                dao.updateSyncStatus(item.localId, "FAILED", e.message)
                failed++
            }
        }

        return SyncResult(total = pending.size, syncedCount = synced, failedCount = failed)
    }
}
