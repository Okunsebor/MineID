package org.minetech.mineid.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(entities = [QueuedBatchEntity::class], version = 1, exportSchema = false)
abstract class MineIdDatabase : RoomDatabase() {
    abstract fun queuedBatchDao(): QueuedBatchDao

    companion object {
        @Volatile
        private var INSTANCE: MineIdDatabase? = null

        fun getDatabase(context: Context): MineIdDatabase {
            return INSTANCE ?: synchronized(this) {
                val instance = Room.databaseBuilder(
                    context.applicationContext,
                    MineIdDatabase::class.java,
                    "mineid_offline_queue.db"
                ).build()
                INSTANCE = instance
                instance
            }
        }
    }
}
