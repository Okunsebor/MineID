package org.minetech.mineid.ui

import android.os.Bundle
import android.text.Editable
import android.text.TextWatcher
import android.view.View
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.collect
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.minetech.mineid.data.local.MineIdDatabase
import org.minetech.mineid.databinding.ActivityBatchRegistrationBinding
import org.minetech.mineid.queue.BatchInputData
import org.minetech.mineid.queue.BatchQueueManager
import org.minetech.mineid.sync.BatchSyncWorker
import org.minetech.mineid.validation.BatchRegistrationValidator
import org.minetech.mineid.validation.ValidationResult

class BatchRegistrationActivity : AppCompatActivity() {

    private lateinit var binding: ActivityBatchRegistrationBinding
    private lateinit var validator: BatchRegistrationValidator
    private lateinit var queueManager: BatchQueueManager
    private lateinit var db: MineIdDatabase

    private var currentGpsLat = 8.4904
    private var currentGpsLng = 8.5201
    private var currentPhotoPath = "img_site_tantalite_001.jpg"
    private var selectedMineralType = "Tantalite"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityBatchRegistrationBinding.inflate(layoutInflater)
        setContentView(binding.root)

        db = MineIdDatabase.getDatabase(this)
        queueManager = BatchQueueManager(db.queuedBatchDao())
        validator = BatchRegistrationValidator()

        setupMineralSpinner()
        setupInlineValidation()
        setupListeners()
        observeOfflineQueueBanner()
    }

    private fun setupMineralSpinner() {
        val minerals = arrayOf("Tantalite", "Lithium (Spodumene)", "Cassiterite (Tin)", "Gold", "Lead/Zinc Ore")
        val adapter = ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, minerals)
        binding.spMineralType.adapter = adapter

        binding.spMineralType.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) {
                selectedMineralType = minerals[position]
                validateMineralTypeInline()
            }
            override fun onNothingSelected(parent: AdapterView<*>?) {}
        }
    }

    /**
     * Inline Validation per DESIGN.md: Validate fields as the miner enters data,
     * not on submit button tap.
     */
    private fun setupInlineValidation() {
        binding.etLicenseNumber.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                validateLicenseInline(s?.toString())
            }
            override fun afterTextChanged(s: Editable?) {}
        })

        binding.etEstimatedWeight.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                validateWeightInline(s?.toString())
            }
            override fun afterTextChanged(s: Editable?) {}
        })
    }

    private fun validateLicenseInline(input: String?): Boolean {
        val result = validator.validateLicenseNumber(input)
        if (result is ValidationResult.Error) {
            binding.tvLicenseError.text = result.message
            binding.tvLicenseError.visibility = View.VISIBLE
            return false
        } else {
            binding.tvLicenseError.visibility = View.GONE
            return true
        }
    }

    private fun validateMineralTypeInline(): Boolean {
        val result = validator.validateMineralType(selectedMineralType)
        if (result is ValidationResult.Error) {
            binding.tvMineralTypeError.text = result.message
            binding.tvMineralTypeError.visibility = View.VISIBLE
            return false
        } else {
            binding.tvMineralTypeError.visibility = View.GONE
            return true
        }
    }

    private fun validateWeightInline(input: String?): Boolean {
        val result = validator.validateWeight(input)
        if (result is ValidationResult.Error) {
            binding.tvWeightError.text = result.message
            binding.tvWeightError.visibility = View.VISIBLE
            return false
        } else {
            binding.tvWeightError.visibility = View.GONE
            return true
        }
    }

    private fun validateGpsInline(): Boolean {
        val result = validator.validateGps(currentGpsLat, currentGpsLng)
        if (result is ValidationResult.Error) {
            binding.tvGpsError.text = result.message
            binding.tvGpsError.visibility = View.VISIBLE
            return false
        } else {
            binding.tvGpsError.visibility = View.GONE
            return true
        }
    }

    private fun validatePhotoInline(): Boolean {
        val result = validator.validatePhoto(currentPhotoPath)
        if (result is ValidationResult.Error) {
            binding.tvPhotoError.text = result.message
            binding.tvPhotoError.visibility = View.VISIBLE
            return false
        } else {
            binding.tvPhotoError.visibility = View.GONE
            return true
        }
    }

    private fun setupListeners() {
        binding.btnRefreshGps.setOnClickListener {
            currentGpsLat = 8.4904 + (Math.random() * 0.01)
            currentGpsLng = 8.5201 + (Math.random() * 0.01)
            binding.tvGpsCoordinates.text = String.format("GPS: %.4f° N, %.4f° E (Auto-Acquired)", currentGpsLat, currentGpsLng)
            validateGpsInline()
        }

        binding.btnCapturePhoto.setOnClickListener {
            currentPhotoPath = "img_site_${selectedMineralType.lowercase().take(5)}_${System.currentTimeMillis()}.jpg"
            binding.tvPhotoPath.text = "Photo: $currentPhotoPath"
            validatePhotoInline()
        }

        binding.btnSubmitQueue.setOnClickListener {
            submitFormToOfflineQueue()
        }

        // Explicit Sync Retry Button per ARCHITECTURE.md rule: Never fail silently
        binding.btnRetrySync.setOnClickListener {
            triggerManualSync()
        }
    }

    private fun triggerManualSync() {
        Toast.makeText(this, "Initiating background queue sync to backend...", Toast.LENGTH_SHORT).show()
        val syncWorkRequest = OneTimeWorkRequestBuilder<BatchSyncWorker>().build()
        WorkManager.getInstance(applicationContext).enqueue(syncWorkRequest)
    }

    /**
     * Submits form to local Room/SQLite queue DB.
     */
    private fun submitFormToOfflineQueue() {
        val licenseInput = binding.etLicenseNumber.text.toString()
        val weightInput = binding.etEstimatedWeight.text.toString()

        val isLicenseOk = validateLicenseInline(licenseInput)
        val isMineralOk = validateMineralTypeInline()
        val isWeightOk = validateWeightInline(weightInput)
        val isGpsOk = validateGpsInline()
        val isPhotoOk = validatePhotoInline()

        if (!isLicenseOk || !isMineralOk || !isWeightOk || !isGpsOk || !isPhotoOk) {
            Toast.makeText(this, "Please fix inline form errors before saving.", Toast.LENGTH_SHORT).show()
            return
        }

        val parsedWeight = weightInput.toDouble()
        val inputData = BatchInputData(
            minerId = "miner_${licenseInput.lowercase().trim()}",
            licenseNumber = licenseInput.trim(),
            mineralType = selectedMineralType,
            estimatedWeightKg = parsedWeight,
            gpsLat = currentGpsLat,
            gpsLng = currentGpsLng,
            sitePhotoPath = currentPhotoPath
        )

        lifecycleScope.launch(Dispatchers.IO) {
            val queuedEntity = queueManager.enqueueBatch(inputData)

            withContext(Dispatchers.Main) {
                Toast.makeText(
                    this@BatchRegistrationActivity,
                    "Batch ${queuedEntity.localId} saved to offline queue!",
                    Toast.LENGTH_SHORT
                ).show()

                // Reset form fields
                binding.etLicenseNumber.setText("")
                binding.etEstimatedWeight.setText("")
            }
        }
    }

    /**
     * Observes live Room DB queue flow per DESIGN.md & ARCHITECTURE.md:
     * Persistent banner is visible whenever there are unsynced records in the queue.
     * Surfaces explicit error messages if syncStatus == "FAILED" so errors NEVER fail silently!
     */
    private fun observeOfflineQueueBanner() {
        lifecycleScope.launch {
            db.queuedBatchDao().getAllBatchesFlow().collect { batchList ->
                val pendingCount = batchList.size
                val failedRecord = batchList.find { it.syncStatus == "FAILED" }

                if (pendingCount > 0) {
                    binding.offlineBanner.visibility = View.VISIBLE
                    if (failedRecord != null) {
                        // Explicit error state surfacing per ARCHITECTURE.md non-negotiable rule
                        val errText = failedRecord.errorMessage ?: "Network Timeout / Fabric Gateway Error"
                        binding.tvOfflineQueueBanner.text = "Sync Failed (${pendingCount} queued): $errText"
                    } else {
                        binding.tvOfflineQueueBanner.text = "Offline Mode: $pendingCount unsynced batch(es) queued in SQLite"
                    }
                } else {
                    // Disappears only once queue is empty
                    binding.offlineBanner.visibility = View.GONE
                }
            }
        }
    }
}
