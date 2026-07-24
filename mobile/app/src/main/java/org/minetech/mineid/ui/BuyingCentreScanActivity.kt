package org.minetech.mineid.ui

import android.content.res.ColorStateList
import android.graphics.Color
import android.os.Bundle
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import org.minetech.mineid.R
import org.minetech.mineid.buyingcentre.ActionResult
import org.minetech.mineid.buyingcentre.BatchDetails
import org.minetech.mineid.buyingcentre.BuyingCentrePresenter
import org.minetech.mineid.databinding.ActivityBuyingCentreScanBinding

class BuyingCentreScanActivity : AppCompatActivity() {

    private lateinit var binding: ActivityBuyingCentreScanBinding
    private lateinit var presenter: BuyingCentrePresenter
    private var currentBatchId: String = "MN-NAS-2026-000482"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityBuyingCentreScanBinding.inflate(layoutInflater)
        setContentView(binding.root)

        presenter = BuyingCentrePresenter()

        setupListeners()
        loadBatchDetails(currentBatchId)
    }

    private fun setupListeners() {
        binding.btnSimulateScan.setOnClickListener {
            val input = binding.etScanBatchId.text.toString().trim()
            val targetId = if (input.isNotBlank()) input else "MN-NAS-2026-000482"
            loadBatchDetails(targetId)
        }

        binding.btnApproveBatch.setOnClickListener {
            val weightStr = binding.etVerifiedWeight.text.toString()
            val weight = weightStr.toDoubleOrNull() ?: 450.5
            val result = presenter.approveBatch(currentBatchId, weight, "bc_nas_01", isLicenseValid = true)
            handleActionResult(result)
        }

        binding.btnRejectBatch.setOnClickListener {
            val notes = binding.etActionNotes.text.toString().trim()
            val result = presenter.rejectBatch(currentBatchId, notes, "bc_nas_01")
            handleActionResult(result)
        }

        binding.btnFlagBatch.setOnClickListener {
            val notes = binding.etActionNotes.text.toString().trim()
            val result = presenter.flagBatch(currentBatchId, notes, "bc_nas_01")
            handleActionResult(result)
        }
    }

    private fun loadBatchDetails(batchId: String) {
        currentBatchId = batchId
        val details = presenter.getBatchDetails(batchId)
        if (details != null) {
            renderBatchDetails(details)
        } else {
            Toast.makeText(this, "Batch '$batchId' not found", Toast.LENGTH_SHORT).show()
        }
    }

    /**
     * Renders batch details card with status badge component per DESIGN.md guidelines:
     * - Pill-shaped background
     * - Color-coded (Green for VERIFIED, Amber for QUEUED/FLAGGED, Red for REJECTED)
     * - ALWAYS paired with text (never color alone)
     */
    private fun renderBatchDetails(details: BatchDetails) {
        binding.tvDisplayBatchId.text = details.batchId
        binding.tvMineralType.text = "Mineral: ${details.mineralType}"
        binding.tvWeightInfo.text = "Est Weight: ${details.estimatedWeightKg} kg | Verified: ${details.verifiedWeightKg ?: "Unweighed"}"
        binding.tvGpsInfo.text = "GPS Location: ${details.gpsLat}° N, ${details.gpsLng}° E"
        binding.tvMinerInfo.text = "Miner Ref: ${details.minerId}"
        binding.tvFabricTxInfo.text = "Fabric Tx: ${details.fabricTxId ?: "Pending"}"

        // Update Pill-Shaped Status Badge (DESIGN.md Rule: Always pair color with text)
        val statusUpper = details.status.uppercase()
        binding.tvStatusBadge.text = "● $statusUpper"

        val (bgColor, textColor) = when (statusUpper) {
            "VERIFIED" -> Pair(ContextCompat.getColor(this, R.color.status_verified), Color.WHITE)
            "REJECTED" -> Pair(ContextCompat.getColor(this, R.color.status_rejected), Color.WHITE)
            "FLAGGED" -> Pair(ContextCompat.getColor(this, R.color.status_flagged), Color.WHITE)
            else -> Pair(ContextCompat.getColor(this, R.color.ochre_500), Color.WHITE) // QUEUED
        }

        binding.tvStatusBadge.backgroundTintList = ColorStateList.valueOf(bgColor)
        binding.tvStatusBadge.setTextColor(textColor)
    }

    private fun handleActionResult(result: ActionResult) {
        when (result) {
            is ActionResult.Success -> {
                Toast.makeText(this, result.message, Toast.LENGTH_LONG).show()
                renderBatchDetails(result.updatedBatch)
            }
            is ActionResult.Error -> {
                Toast.makeText(this, result.errorMessage, Toast.LENGTH_LONG).show()
            }
        }
    }
}
