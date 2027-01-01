Pod::Spec.new do |s|
  s.name           = 'PassphraseCipher'
  s.version        = '1.0.0'
  s.summary        = 'Passphrase encryption with CryptoKit and CommonCrypto'
  s.description    = s.summary
  s.license        = 'UNLICENSED'
  s.author         = 'Hitokoyomi'
  s.homepage       = 'https://github.com/fluxrozin/hitokoyomi'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/fluxrozin/hitokoyomi.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
