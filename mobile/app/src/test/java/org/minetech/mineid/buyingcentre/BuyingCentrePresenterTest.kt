package org.minetech.mineid.buyingcentre

import org.junit.Assert.*
import org.junit.Test

class BuyingCentrePresenterTest {

    private val presenter = BuyingCentrePresenter()

    @Test
    fun `getBatchDetails returns batch metadata`() {
        val details = presenter.getBatchDetails("MN-NAS-2026-000482")
        assertNotNull(details)
        assertEquals("MN-NAS-2026-000482", details?.batchId)
        assertEquals("Tantalite Ore (30%+ Ta2O5)", details?.mineralType)
    }

    @Test
    fun `approveBatch updates status to VERIFIED when license is valid`() {
        val result = presenter.approveBatch("MN-NAS-2026-000482", 450.5, "bc_nas_01", isLicenseValid = true)
        assertTrue(result is ActionResult.Success)

        val success = result as ActionResult.Success
        assertEquals("VERIFIED", success.updatedBatch.status)
        assertEquals(450.5, success.updatedBatch.verifiedWeightKg)
        assertNotNull(success.updatedBatch.fabricTxId)
    }

    @Test
    fun `approveBatch blocks approval when miner license is expired`() {
        val result = presenter.approveBatch("MN-NAS-2026-000482", 450.5, "bc_nas_01", isLicenseValid = false)
        assertTrue(result is ActionResult.Error)

        val error = result as ActionResult.Error
        assertTrue(error.errorMessage.contains("Miner license is expired"))
    }

    @Test
    fun `rejectBatch updates status to REJECTED with reason`() {
        val result = presenter.rejectBatch("MN-NAS-2026-000482", "Ore sample failed density test", "bc_nas_01")
        assertTrue(result is ActionResult.Success)

        val success = result as ActionResult.Success
        assertEquals("REJECTED", success.updatedBatch.status)
        assertEquals("Ore sample failed density test", success.updatedBatch.flagReason)
    }

    @Test
    fun `flagBatch updates status to FLAGGED for regulator review`() {
        val result = presenter.flagBatch("MN-NAS-2026-000482", "Geolocation discrepancy", "bc_nas_01")
        assertTrue(result is ActionResult.Success)

        val success = result as ActionResult.Success
        assertEquals("FLAGGED", success.updatedBatch.status)
        assertEquals("Geolocation discrepancy", success.updatedBatch.flagReason)
    }
}
