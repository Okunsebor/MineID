package org.minetech.mineid.queue

import org.minetech.mineid.data.local.QueuedBatchDao
import org.minetech.mineid.data.local.QueuedBatchEntity
import java.util.UUID

data class BatchInputData(
    val minerId: String,
    val licenseNumber: String,
    val mineralType: String,
    val estimatedWeightKg: Double,
    val gpsLat: Double,
    val gpsLng: Double,
    val sitePhotoPath: String
)

/**
 * Handles writing batch records to the local Room database queue.
 * Keeps business & queue logic separate from UI Activity classes.
 */
class BatchQueueManager(private val dao: QueuedBatchDao) {

    /**
     * Writes batch to local Room/SQLite queue DB.
     */
    suspend fun enqueueBatch(input: BatchInputData): QueuedBatchEntity {
        val entity = QueuedBatchEntity(
            localId = "local_${UUID.randomUUID()}",
            minerId = input.minerId,
            licenseNumber = input.licenseNumber,
            mineralType = input.mineralType,
            estimatedWeightKg = input.estimatedWeightKg,
            gpsLat = input.gpsLat,
            gpsLng = input.gpsLng,
            sitePhotoPath = input.sitePhotoPath,
            capturedAt = System.currentTimeMillis().toString(),
            syncStatus = "QUEUED"
        )
        val generatedId = dao.insertBatch(entity)
        return entity.copy(id = generatedId)
    }

    /**
     * Gets total count of unsynced records currently queued in local SQLite database.
     */
    suspend fun getQueuedCount(): Int {
        return dao.getPendingBatches().size
    }
}
