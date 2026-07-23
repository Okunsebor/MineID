package org.minetech.mineid.data.local

import androidx.room.*
import kotlinx.coroutines.flow.Flow

@Dao
interface QueuedBatchDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertBatch(batch: QueuedBatchEntity): Long

    @Query("SELECT * FROM queued_mineral_batches WHERE syncStatus = 'QUEUED' OR syncStatus = 'FAILED'")
    suspend fun getPendingBatches(): List<QueuedBatchEntity>

    @Query("SELECT * FROM queued_mineral_batches ORDER BY id DESC")
    fun getAllBatchesFlow(): Flow<List<QueuedBatchEntity>>

    @Query("UPDATE queued_mineral_batches SET syncStatus = :status, errorMessage = :error WHERE localId = :localId")
    suspend fun updateSyncStatus(localId: String, status: String, error: String? = null)

    @Query("DELETE FROM queued_mineral_batches WHERE localId = :localId")
    suspend fun deleteByLocalId(localId: String)
}
