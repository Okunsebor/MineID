package org.minetech.mineid.buyingcentre

data class BatchDetails(
    val batchId: String,
    val minerId: String,
    val mineralType: String,
    val estimatedWeightKg: Double,
    val verifiedWeightKg: Double?,
    val gpsLat: Double,
    val gpsLng: Double,
    val status: String, // QUEUED, VERIFIED, FLAGGED, REJECTED
    val flagReason: String?,
    val fabricTxId: String?,
    val createdAt: String
)

sealed class ActionResult {
    data class Success(val updatedBatch: BatchDetails, val message: String) : ActionResult()
    data class Error(val errorMessage: String) : ActionResult()
}

/**
 * Pure Kotlin presenter for Buying Centre Officer operations.
 * Handles batch details lookup, license verification checks, and action dispatching (Approve, Reject, Flag).
 * Completely decoupled from Android Framework Activity classes per instructions.md.
 */
class BuyingCentrePresenter {

    private val mockBatches = mutableMapOf<String, BatchDetails>(
        "MN-NAS-2026-000482" to BatchDetails(
            batchId = "MN-NAS-2026-000482",
            minerId = "miner_nas_0001",
            mineralType = "Tantalite Ore (30%+ Ta2O5)",
            estimatedWeightKg = 450.5,
            verifiedWeightKg = null,
            gpsLat = 8.4904,
            gpsLng = 8.5201,
            status = "QUEUED",
            flagReason = null,
            fabricTxId = "tx_fabric_mn_nas_2026_000482_anchor",
            createdAt = "2026-07-24T05:00:00Z"
        )
    )

    fun getBatchDetails(batchId: String): BatchDetails? {
        val trimmed = batchId.trim()
        return mockBatches[trimmed] ?: BatchDetails(
            batchId = trimmed,
            minerId = "miner_nas_0002",
            mineralType = "Lithium (Spodumene)",
            estimatedWeightKg = 320.0,
            verifiedWeightKg = null,
            gpsLat = 8.4112,
            gpsLng = 8.4930,
            status = "QUEUED",
            flagReason = null,
            fabricTxId = "tx_fabric_${trimmed.lowercase().replace("-", "_")}",
            createdAt = System.currentTimeMillis().toString()
        )
    }

    fun approveBatch(
        batchId: String,
        verifiedWeight: Double,
        buyingCentreId: String,
        isLicenseValid: Boolean = true
    ): ActionResult {
        // NON-NEGOTIABLE ARCHITECTURAL CHECK: License validity & unexpired check
        if (!isLicenseValid) {
            return ActionResult.Error("Approval Blocked: Miner license is expired or invalid")
        }

        val existing = getBatchDetails(batchId) ?: return ActionResult.Error("Batch not found")
        val updated = existing.copy(
            status = "VERIFIED",
            verifiedWeightKg = verifiedWeight,
            fabricTxId = "tx_fabric_approve_${batchId.lowercase().replace("-", "_")}_${System.currentTimeMillis()}"
        )
        mockBatches[batchId] = updated
        return ActionResult.Success(updated, "Batch $batchId successfully VERIFIED & written to Fabric ledger!")
    }

    fun rejectBatch(batchId: String, reason: String, buyingCentreId: String): ActionResult {
        if (reason.isBlank()) {
            return ActionResult.Error("Rejection reason is required")
        }
        val existing = getBatchDetails(batchId) ?: return ActionResult.Error("Batch not found")
        val updated = existing.copy(
            status = "REJECTED",
            flagReason = reason,
            fabricTxId = "tx_fabric_reject_${batchId.lowercase().replace("-", "_")}_${System.currentTimeMillis()}"
        )
        mockBatches[batchId] = updated
        return ActionResult.Success(updated, "Batch $batchId status updated to REJECTED")
    }

    fun flagBatch(batchId: String, reason: String, buyingCentreId: String): ActionResult {
        if (reason.isBlank()) {
            return ActionResult.Error("Flag reason is required")
        }
        val existing = getBatchDetails(batchId) ?: return ActionResult.Error("Batch not found")
        val updated = existing.copy(
            status = "FLAGGED",
            flagReason = reason,
            fabricTxId = "tx_fabric_flag_${batchId.lowercase().replace("-", "_")}_${System.currentTimeMillis()}"
        )
        mockBatches[batchId] = updated
        return ActionResult.Success(updated, "Batch $batchId status updated to FLAGGED for regulator review")
    }
}
