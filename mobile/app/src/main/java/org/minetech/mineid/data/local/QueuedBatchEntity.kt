package org.minetech.mineid.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "queued_mineral_batches")
data class QueuedBatchEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    val localId: String,
    val minerId: String,
    val licenseNumber: String,
    val mineralType: String,
    val estimatedWeightKg: Double,
    val gpsLat: Double,
    val gpsLng: Double,
    val sitePhotoPath: String,
    val capturedAt: String,
    val syncStatus: String = "QUEUED", // QUEUED, SYNCING, FAILED
    val errorMessage: String? = null
)
