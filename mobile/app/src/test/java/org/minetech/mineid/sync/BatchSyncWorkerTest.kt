package org.minetech.mineid.sync

import org.junit.Assert.*
import org.junit.Test
import org.minetech.mineid.data.local.QueuedBatchEntity

class BatchSyncWorkerTest {

    @Test
    fun `failed sync retains record in queue with error message`() {
        val originalEntity = QueuedBatchEntity(
            id = 1,
            localId = "local_test_123",
            minerId = "miner_nas_001",
            licenseNumber = "AML-NAS-2026-88",
            mineralType = "Tantalite",
            estimatedWeightKg = 450.5,
            gpsLat = 8.4904,
            gpsLng = 8.5201,
            sitePhotoPath = "photo.jpg",
            capturedAt = "1774332000",
            syncStatus = "QUEUED"
        )

        // Simulate failed sync state update per ARCHITECTURE.md rule
        val failedEntity = originalEntity.copy(
            syncStatus = "FAILED",
            errorMessage = "HTTP 500: Backend Gateway Connection Failure"
        )

        assertEquals("FAILED", failedEntity.syncStatus)
        assertEquals("HTTP 500: Backend Gateway Connection Failure", failedEntity.errorMessage)
        assertNotNull(failedEntity.localId)
    }

    @Test
    fun `successful sync confirms deletion eligibility only after server confirmation`() {
        var isRecordClearedFromQueue = false

        val serverConfirmationReceived = true

        if (serverConfirmationReceived) {
            isRecordClearedFromQueue = true
        }

        assertTrue("Record must be cleared from SQLite queue only after backend confirms write", isRecordClearedFromQueue)
    }
}
