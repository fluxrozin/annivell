import CommonCrypto
import CryptoKit
import ExpoModulesCore
import Security

/// バックアップの暗号化に使う計算。形式は src/backup/sealed.ts で決める。
public final class PassphraseCipherModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PassphraseCipher")

    Function("randomBytes") { (length: Int) throws -> Data in
      var bytes = [UInt8](repeating: 0, count: length)
      guard SecRandomCopyBytes(kSecRandomDefault, length, &bytes) == errSecSuccess else {
        throw CipherFailedException()
      }
      return Data(bytes)
    }

    // PBKDF2-HMAC-SHA256 で、256ビットの鍵を作る。
    AsyncFunction("deriveKey") { (passphrase: String, salt: Data, iterations: Int) throws -> Data in
      let password = Array(passphrase.utf8CString)
      let saltBytes = [UInt8](salt)
      let keyLength = kCCKeySizeAES256
      var key = [UInt8](repeating: 0, count: keyLength)
      let status = CCKeyDerivationPBKDF(
        CCPBKDFAlgorithm(kCCPBKDF2),
        password, password.count - 1, // 末尾の終わりの印は含めない
        saltBytes, saltBytes.count,
        CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256),
        UInt32(iterations),
        &key, keyLength
      )
      guard status == Int32(kCCSuccess) else {
        throw CipherFailedException()
      }
      return Data(key)
    }

    AsyncFunction("seal") { (key: Data, nonce: Data, header: Data, data: Data) throws -> Data in
      let box = try AES.GCM.seal(
        data, using: SymmetricKey(data: key), nonce: AES.GCM.Nonce(data: nonce), authenticating: header
      )
      return box.ciphertext + box.tag
    }

    AsyncFunction("open") { (key: Data, nonce: Data, header: Data, data: Data) throws -> Data in
      let box = try AES.GCM.SealedBox(
        nonce: AES.GCM.Nonce(data: nonce), ciphertext: data.dropLast(16), tag: data.suffix(16)
      )
      return try AES.GCM.open(box, using: SymmetricKey(data: key), authenticating: header)
    }
  }
}

final class CipherFailedException: Exception {
  override var reason: String {
    "The system could not complete the cryptographic operation"
  }
}
