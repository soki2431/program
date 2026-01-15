import React from 'react'

export default function SettingsPanel({ settings, onSettingsChange, onClose }) {
  const updateSetting = (key, value) => {
    onSettingsChange({ ...settings, [key]: value })
  }

  const resetToDefaults = () => {
    onSettingsChange({
      resolution: [1080, 1920],
      quality: 'medium',
      ken_burns: true,
      saturation: 0.78,
      contrast: 1.18,
      vignette: true,
      vignette_strength: 0.4,
      grain: true,
      grain_opacity: 0.18
    })
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content max-w-lg" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-white">SETTINGS</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Output Section */}
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-gray-400 mb-3">OUTPUT</h3>

          <div className="space-y-4">
            {/* Resolution */}
            <div>
              <label className="block text-sm text-gray-300 mb-2">Resolution</label>
              <div className="space-y-2">
                {[
                  { value: [1080, 1920], label: '1080x1920 (9:16)', desc: 'Vertical - Default' },
                  { value: [1080, 1350], label: '1080x1350 (4:5)', desc: 'Instagram Portrait' },
                  { value: [1080, 1080], label: '1080x1080 (1:1)', desc: 'Square' }
                ].map((option) => (
                  <label
                    key={option.label}
                    className="flex items-center gap-3 p-3 rounded-lg bg-dark-800 cursor-pointer hover:bg-dark-600"
                  >
                    <input
                      type="radio"
                      name="resolution"
                      checked={JSON.stringify(settings.resolution) === JSON.stringify(option.value)}
                      onChange={() => updateSetting('resolution', option.value)}
                      className="text-blue-500"
                    />
                    <div>
                      <span className="text-gray-300">{option.label}</span>
                      <span className="text-gray-500 text-sm ml-2">{option.desc}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Quality */}
            <div>
              <label className="block text-sm text-gray-300 mb-2">Quality</label>
              <div className="space-y-2">
                {[
                  { value: 'high', label: 'High', desc: 'Slower render' },
                  { value: 'medium', label: 'Medium', desc: 'Default' },
                  { value: 'low', label: 'Low', desc: 'Faster render' }
                ].map((option) => (
                  <label
                    key={option.value}
                    className="flex items-center gap-3 p-3 rounded-lg bg-dark-800 cursor-pointer hover:bg-dark-600"
                  >
                    <input
                      type="radio"
                      name="quality"
                      checked={settings.quality === option.value}
                      onChange={() => updateSetting('quality', option.value)}
                      className="text-blue-500"
                    />
                    <div>
                      <span className="text-gray-300">{option.label}</span>
                      <span className="text-gray-500 text-sm ml-2">({option.desc})</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Motion Effects Section */}
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-gray-400 mb-3">MOTION EFFECTS</h3>

          <label className="flex items-center justify-between p-3 rounded-lg bg-dark-800">
            <span className="text-gray-300">Ken Burns Effect</span>
            <input
              type="checkbox"
              checked={settings.ken_burns}
              onChange={(e) => updateSetting('ken_burns', e.target.checked)}
              className="w-5 h-5 rounded text-blue-500"
            />
          </label>
        </div>

        {/* Visual Style Section */}
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-gray-400 mb-3">VISUAL STYLE</h3>

          <div className="space-y-4">
            {/* Saturation */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm text-gray-300">Saturation</label>
                <span className="text-sm text-gray-400">{Math.round(settings.saturation * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1.5"
                step="0.01"
                value={settings.saturation}
                onChange={(e) => updateSetting('saturation', parseFloat(e.target.value))}
                className="w-full"
              />
            </div>

            {/* Contrast */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm text-gray-300">Contrast</label>
                <span className="text-sm text-gray-400">{Math.round(settings.contrast * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="2"
                step="0.01"
                value={settings.contrast}
                onChange={(e) => updateSetting('contrast', parseFloat(e.target.value))}
                className="w-full"
              />
            </div>

            {/* Vignette */}
            <label className="flex items-center justify-between p-3 rounded-lg bg-dark-800">
              <span className="text-gray-300">Vignette</span>
              <input
                type="checkbox"
                checked={settings.vignette}
                onChange={(e) => updateSetting('vignette', e.target.checked)}
                className="w-5 h-5 rounded text-blue-500"
              />
            </label>

            {settings.vignette && (
              <div className="pl-4">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm text-gray-300">Vignette Strength</label>
                  <span className="text-sm text-gray-400">{Math.round(settings.vignette_strength * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={settings.vignette_strength}
                  onChange={(e) => updateSetting('vignette_strength', parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>
            )}

            {/* Film Grain */}
            <label className="flex items-center justify-between p-3 rounded-lg bg-dark-800">
              <span className="text-gray-300">Film Grain</span>
              <input
                type="checkbox"
                checked={settings.grain}
                onChange={(e) => updateSetting('grain', e.target.checked)}
                className="w-5 h-5 rounded text-blue-500"
              />
            </label>

            {settings.grain && (
              <div className="pl-4">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm text-gray-300">Grain Opacity</label>
                  <span className="text-sm text-gray-400">{Math.round(settings.grain_opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.5"
                  step="0.01"
                  value={settings.grain_opacity}
                  onChange={(e) => updateSetting('grain_opacity', parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>
            )}
          </div>
        </div>

        {/* Reset Button */}
        <div className="pt-4 border-t border-dark-500">
          <button
            onClick={resetToDefaults}
            className="btn btn-secondary w-full"
          >
            Reset to Defaults
          </button>
        </div>
      </div>
    </div>
  )
}
