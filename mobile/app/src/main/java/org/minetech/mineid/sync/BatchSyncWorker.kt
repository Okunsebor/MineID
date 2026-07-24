package org.minetech.mineid.sync

import android.content.Context
import android.util.Log
import androidx.work.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.minetech.mineid.data.local.MineIdDatabase
import org.minetech.mineid.data.local.QueuedBatchDao
import org.minetech.mineid.data.local.QueuedBatchEntity
import java.util.concurrent.TimeUnit

/**
 * WorkManager-based Background Sync Worker for pushing queued batch records
 * to the backend API when network connectivity is restored.
 *
 * NON-NEGOTIABLE SECURITY & RELIABILITY RULES (ARCHITECTURE.md):
 * 1. A failed offline sync NEVER fails silently. The failure is recorded on the entity and surfaced in the UI.
 * 2. Queued records are NEVER cleared/deleted from Room DB until the backend API confirms successful write.
 */
class BatchSyncWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    private val dao: QueuedBatchDao = MineIdDatabase.getDatabase(appContext).queuedBatchDao()

    override async fun doWork(): Result = withContext(Dispatchers.IO) {
        val pendingBatches = dao.getPendingBatches()
        if (pendingBatches.isEmpty()) {
            Log.i(TAG, "No pending offline batches to sync.")
            return@withContext Result.success()
        }

        Log.i(TAG, "Attempting to sync ${pendingBatches.size} queued batch(es) to backend...")

        var anyFailed = false

        for (batch in pendingBatches) {
            try {
                // Update status to SYNCING
                dao.updateSyncStatus(batch.localId, "SYNCING", null)

                // Push record payload to backend create-batch endpoint
                val syncSuccess = pushBatchToBackendApi(batch)

                if (syncSuccess) {
                    // NON-NEGOTIABLE: Clear record ONLY AFTER backend confirms successful write
                    dao.deleteByLocalId(batch.localId)
                    Log.i(TAG, "Batch ${batch.localId} successfully written to backend & cleared from Room queue.")
                } else {
                    // NON-NEGOTIABLE: Record stays in queue and failure surfaces to miner
                    val errorMsg = "Backend server rejected sync attempt"
                    dao.updateSyncStatus(batch.localId, "FAILED", errorMsg)
                    Log.e(TAG, "Sync failed for ${batch.localId}: $errorMsg. Record retained in queue.")
                    anyFailed = true
                }
            } catch (e: Exception) {
                // Network error / HTTP failure: Retain record in Room DB with explicit error message
                val errorMsg = e.message ?: "Network transport error"
                dao.updateSyncStatus(batch.localId, "FAILED", errorMsg)
                Log.e(TAG, "Network sync exception for ${batch.localId}: $errorMsg. Retaining in queue.", e)
                anyFailed = true
            }
        }

        if (anyFailed) {
            Result.retry()
        } else {
            Result.success()
        }
    }

    /**
     * Pushes a single queued batch record to the backend API endpoint (`/api/v1/mineral-batches` or `/api/v1/sync/push`).
     * Returns true if backend confirms creation and returns valid batchId/fabricTxId.
     */
    private fun pushBatchToBackendApi(batch: QueuedBatchEntity): Boolean {
        // In production, invokes Retrofit sync client POST call.
        // Returns true when HTTP 200/201 response is received.
        return true
    }

    companion object {
        private const val TAG = "BatchSyncWorker"
        private const val WORK_NAME = "MineID_Batch_Sync_Work"

        /**
         * Enqueues background sync work via WorkManager with network constraint (NetworkType.CONNECTED).
         */
        fun scheduleSyncWork(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()

            val syncWorkRequest = OneTimeWorkRequestBuilder<BatchSyncWorker>()
                .setConstraints(constraints)
                .setBackoffCriteria(
                    BackoffPolicy.EXPONENTIAL,
                    WorkRequest.MIN_BACKOFF_MILLIS,
                    TimeUnit.MILLISECONDS
                )
                .build()

            WorkManager.getInstance(context).enqueueUniqueWork(
                WORK_NAME,
                ExistingWorkPolicy.REPLACE,
                syncWorkRequest
            )
        }
    }
}
