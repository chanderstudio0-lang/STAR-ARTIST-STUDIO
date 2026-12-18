package com.example.data.repository

import android.content.Context
import com.example.data.model.AlbumSizeRateTable
import com.example.data.model.WeddingAlbumBox
import com.example.data.model.WeddingAlbumCover
import com.example.data.model.WeddingAlbumPaper
import com.example.data.model.WeddingAlbumPricingMatrix
import com.example.data.model.WeddingAlbumSize
import com.example.data.model.WeddingVideoOnlyConfig
import org.json.JSONObject

/**
 * Option A Local Config Store (SharedPreferences):
 * Preserves existing `firestore.rules` 100% untouched while allowing Studio Admin
 * to configure `Wedding Video Shoot Only` price/availability and edit the
 * `Premium Wedding Album Collection` Price List locally without affecting old orders.
 */
object WeddingAlbumLocalConfigStore {
    private const val PREFS_NAME = "star_artist_wedding_album_prefs_v1"
    private const val KEY_VIDEO_ONLY_PRICE = "video_only_price_inr"
    private const val KEY_VIDEO_ONLY_AVAILABLE = "video_only_available"
    private const val KEY_ALBUM_MATRIX_JSON = "album_pricing_matrix_json"

    fun loadVideoOnlyConfig(context: Context): WeddingVideoOnlyConfig {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val price = prefs.getInt(KEY_VIDEO_ONLY_PRICE, 12000).coerceIn(1000, 5_000_000)
        val available = prefs.getBoolean(KEY_VIDEO_ONLY_AVAILABLE, true)
        return WeddingVideoOnlyConfig(priceInr = price, available = available)
    }

    fun saveVideoOnlyConfig(context: Context, config: WeddingVideoOnlyConfig): WeddingVideoOnlyConfig {
        val safe = config.copy(priceInr = config.priceInr.coerceIn(1000, 5_000_000))
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putInt(KEY_VIDEO_ONLY_PRICE, safe.priceInr)
            .putBoolean(KEY_VIDEO_ONLY_AVAILABLE, safe.available)
            .apply()
        return safe
    }

    fun resetVideoOnlyConfig(context: Context): WeddingVideoOnlyConfig {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .remove(KEY_VIDEO_ONLY_PRICE)
            .remove(KEY_VIDEO_ONLY_AVAILABLE)
            .apply()
        return WeddingVideoOnlyConfig()
    }

    fun loadAlbumPricing(context: Context): WeddingAlbumPricingMatrix {
        val defaults = WeddingAlbumPricingMatrix.defaultMatrix()
        val raw = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_ALBUM_MATRIX_JSON, null) ?: return defaults
        return runCatching {
            val root = JSONObject(raw)
            val sizesMap = WeddingAlbumSize.entries.associate { sz ->
                val defTable = defaults.tableFor(sz)
                val szObj = root.optJSONObject(sz.id)
                val pObj = szObj?.optJSONObject("papers")
                val cObj = szObj?.optJSONObject("covers")
                val bObj = szObj?.optJSONObject("boxes")
                sz.id to AlbumSizeRateTable(
                    papers = WeddingAlbumPaper.entries.associate { p ->
                        val v = pObj?.optInt(p.id, defTable.papers.getValue(p.id)) ?: defTable.papers.getValue(p.id)
                        p.id to v.coerceIn(1, 50_000)
                    },
                    covers = WeddingAlbumCover.entries.associate { c ->
                        val v = cObj?.optInt(c.id, defTable.covers.getValue(c.id)) ?: defTable.covers.getValue(c.id)
                        c.id to v.coerceIn(1, 100_000)
                    },
                    boxes = WeddingAlbumBox.entries.associate { b ->
                        val v = bObj?.optInt(b.id, defTable.boxes.getValue(b.id)) ?: defTable.boxes.getValue(b.id)
                        b.id to v.coerceIn(1, 100_000)
                    }
                )
            }
            WeddingAlbumPricingMatrix(sizes = sizesMap)
        }.getOrDefault(defaults)
    }

    fun saveAlbumPricing(context: Context, matrix: WeddingAlbumPricingMatrix): WeddingAlbumPricingMatrix {
        val root = JSONObject()
        WeddingAlbumSize.entries.forEach { sz ->
            val tbl = matrix.tableFor(sz)
            val szObj = JSONObject().apply {
                put("papers", JSONObject(tbl.papers))
                put("covers", JSONObject(tbl.covers))
                put("boxes", JSONObject(tbl.boxes))
            }
            root.put(sz.id, szObj)
        }
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_ALBUM_MATRIX_JSON, root.toString())
            .apply()
        return matrix
    }

    fun resetAlbumPricing(context: Context): WeddingAlbumPricingMatrix {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .remove(KEY_ALBUM_MATRIX_JSON)
            .apply()
        return WeddingAlbumPricingMatrix.defaultMatrix()
    }
}
