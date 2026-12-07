/**
 * Sign in with Apple IAP — App Store 결제 검증 (B44)
 *
 * App Store Server API로 거래(transactionId)를 조회하고, 받은 JWS(signedTransactionInfo)를
 * Apple 루트 인증서 체인으로 서명 검증한 뒤 디코드한다.
 * App Store Server Notifications V2(signedPayload) 검증도 같은 검증기를 쓴다.
 *
 * env (App Store Connect → Users and Access → Integrations → In-App Purchase 키):
 *   - APPLE_IAP_PRIVATE_KEY  : .p8 PEM 내용 (-----BEGIN PRIVATE KEY----- ...). 줄바꿈이 \n 리터럴이어도 처리.
 *   - APPLE_IAP_KEY_ID       : 그 키의 Key ID
 *   - APPLE_IAP_ISSUER_ID    : Issuer ID (UUID)
 *   - APPLE_IAP_BUNDLE_ID    : 번들 ID (기본 com.trendsoccer.app)
 *   - APPLE_IAP_APP_APPLE_ID : 숫자 App ID. 운영(Production) 알림(ASSN V2) 검증에 필요. 샌드박스는 불필요.
 *
 * ⚠️ 로그인용 Sign in with Apple 키(APPLE_SIGNIN_*, Key ID TF2KUJ77XA)와는 **다른 별도 키**다.
 *    App Store Server API는 In-App Purchase 타입 키 + Issuer ID가 필요하다.
 */

import {
  AppStoreServerAPIClient,
  Environment,
  SignedDataVerifier,
  type JWSTransactionDecodedPayload,
  type JWSRenewalInfoDecodedPayload,
  type ResponseBodyV2DecodedPayload,
} from '@apple/app-store-server-library'

export const APPLE_IAP_BUNDLE_ID =
  process.env.APPLE_IAP_BUNDLE_ID || 'com.trendsoccer.app'

const APP_APPLE_ID = process.env.APPLE_IAP_APP_APPLE_ID
  ? Number(process.env.APPLE_IAP_APP_APPLE_ID)
  : undefined

// Apple Root CA (DER) — App Store JWS 인증서 체인 검증용. apple.com/certificateauthority 배포본.
const APPLE_ROOT_CA_G3_B64 =
  'MIICQzCCAcmgAwIBAgIILcX8iNLFS5UwCgYIKoZIzj0EAwMwZzEbMBkGA1UEAwwSQXBwbGUgUm9vdCBDQSAtIEczMSYwJAYDVQQLDB1BcHBsZSBDZXJ0aWZpY2F0aW9uIEF1dGhvcml0eTETMBEGA1UECgwKQXBwbGUgSW5jLjELMAkGA1UEBhMCVVMwHhcNMTQwNDMwMTgxOTA2WhcNMzkwNDMwMTgxOTA2WjBnMRswGQYDVQQDDBJBcHBsZSBSb290IENBIC0gRzMxJjAkBgNVBAsMHUFwcGxlIENlcnRpZmljYXRpb24gQXV0aG9yaXR5MRMwEQYDVQQKDApBcHBsZSBJbmMuMQswCQYDVQQGEwJVUzB2MBAGByqGSM49AgEGBSuBBAAiA2IABJjpLz1AcqTtkyJygRMc3RCV8cWjTnHcFBbZDuWmBSp3ZHtfTjjTuxxEtX/1H7YyYl3J6YRbTzBPEVoA/VhYDKX1DyxNB0cTddqXl5dvMVztK517IDvYuVTZXpmkOlEKMaNCMEAwHQYDVR0OBBYEFLuw3qFYM4iapIqZ3r6966/ayySrMA8GA1UdEwEB/wQFMAMBAf8wDgYDVR0PAQH/BAQDAgEGMAoGCCqGSM49BAMDA2gAMGUCMQCD6cHEFl4aXTQY2e3v9GwOAEZLuN+yRhHFD/3meoyhpmvOwgPUnPWTxnS4at+qIxUCMG1mihDK1A3UT82NQz60imOlM27jbdoXt2QfyFMm+YhidDkLF1vLUagM6BgD56KyKA=='

const APPLE_ROOT_CA_G2_B64 =
  'MIIFkjCCA3qgAwIBAgIIAeDltYNno+AwDQYJKoZIhvcNAQEMBQAwZzEbMBkGA1UEAwwSQXBwbGUgUm9vdCBDQSAtIEcyMSYwJAYDVQQLDB1BcHBsZSBDZXJ0aWZpY2F0aW9uIEF1dGhvcml0eTETMBEGA1UECgwKQXBwbGUgSW5jLjELMAkGA1UEBhMCVVMwHhcNMTQwNDMwMTgxMDA5WhcNMzkwNDMwMTgxMDA5WjBnMRswGQYDVQQDDBJBcHBsZSBSb290IENBIC0gRzIxJjAkBgNVBAsMHUFwcGxlIENlcnRpZmljYXRpb24gQXV0aG9yaXR5MRMwEQYDVQQKDApBcHBsZSBJbmMuMQswCQYDVQQGEwJVUzCCAiIwDQYJKoZIhvcNAQEBBQADggIPADCCAgoCggIBANgREkhI2imKScUcx+xuM23+TfvgHN6sXuI2pyT5f1BrTM65MFQn5bPW7SXmMLYFN14UIhHF6Kob0vuy0gmVOKTvKkmMXT5xZgM4+xb1hYjkWpIMBDLyyED7Ul+f9sDx47pFoFDVEovy3d6RhiPw9bZyLgHaC/YuOQhfGaFjQQscp5TBhsRTL3b2CtcM0YM/GlMZ81fVJ3/8E7j4ko380yhDPLVoACVdJ2LT3VXdRCCQgzWTxb+4Gftr49wIQuavbfqeQMpOhYV4SbHXw8EwOTKrfl+q04tvny0aIWhwZ7Oj8ZhBbZF8+NfbqOdfIRqMM78xdLe40fTgIvS/cjTf94FNcX1RoeKz8NMoFnNvzcytN31O661A4T+B/fc9Cj6i8b0xlilZ3MIZgIxbdMYs0xBTJh0UT8TUgWY8h2czJxQI6bR3hDRSj4n4aJgXv8O7qhOTH11UL6jHfPsNFL4VPSQ08prcdUFmIrQB1guvkJ4M6mL4m1k8COKWNORj3rw31OsMiANDC1CvoDTdUE0V+1ok2Az6DGOeHwOx4e7hqkP0ZmUoNwIx7wHHHtHMn23KVDpA287PT0aLSmWaasZobNfMmRtHsHLDd4/E92GcdB/O/WuhwpyUgquUoue9G7q5cDmVF8Up8zlYNPXEpMZ7YLlmQ1A/bmH8DvmGqmAMQ0uVAgMBAAGjQjBAMB0GA1UdDgQWBBTEmRNsGAPCe8CjoA1/coB6HHcmjTAPBgNVHRMBAf8EBTADAQH/MA4GA1UdDwEB/wQEAwIBBjANBgkqhkiG9w0BAQwFAAOCAgEAUabz4vS4PZO/Lc4Pu1vhVRROTtHlznldgX/+tvCHM/jvlOV+3Gp5pxy+8JS3ptEwnMgNCnWefZKVfhidfsJxaXwU6s+DDuQUQp50DhDNqxq6EWGBeNjxtUVAeKuowM77fWM3aPbn+6/Gw0vsHzYmE1SGlHKy6gLti23kDKaQwFd1z4xCfVzmMX3zybKSaUYOiPjjLUKyOKimGY3xn83uamW8GrAlvacp/fQ+onVJv57byfenHmOZ4VxG/5IFjPoeIPmGlFYl5bRXOJ3riGQUIUkhOb9iZqmxospvPyFgxYnURTbImHy99v6ZSYA7LNKmp4gDBDEZt7Y6YUX6yfIjyGNzv1aJMbDZfGKnexWoiIqrOEDCzBL/FePwN983csvMmOa/orz6JopxVtfnJBtIRD6e/J/JzBrsQzwBvDR4yGn1xuZW7AYJNpDrFEobXsmII9oDMJELuDY++ee1KG++P+w8j2Ud5cAeh6Squpj9kuNsJnfdBrRkBof0Tta6SqoWqPQFZ2aWuuJVecMsXUmPgEkrihLHdoBR37q9ZV0+N0djMenl9MU/S60EinpxLK8JQzcPqOMyT/RFtm2XNuyE9QoB6he7hY1Ck3DDUOUUi78/w0EP3SIEIwiKum1xRKtzCTrJ+VKACd+66eYWyi4uTLLT3OUEVLLUNIAytbwPF+E='

const APPLE_ROOTS: Buffer[] = [
  Buffer.from(APPLE_ROOT_CA_G3_B64, 'base64'),
  Buffer.from(APPLE_ROOT_CA_G2_B64, 'base64'),
]

export function appleIapConfigured(): boolean {
  return !!(
    process.env.APPLE_IAP_PRIVATE_KEY &&
    process.env.APPLE_IAP_KEY_ID &&
    process.env.APPLE_IAP_ISSUER_ID
  )
}

function getSigningKey(): string {
  return (process.env.APPLE_IAP_PRIVATE_KEY || '').replace(/\\n/g, '\n')
}

function makeClient(env: Environment): AppStoreServerAPIClient {
  return new AppStoreServerAPIClient(
    getSigningKey(),
    process.env.APPLE_IAP_KEY_ID!,
    process.env.APPLE_IAP_ISSUER_ID!,
    APPLE_IAP_BUNDLE_ID,
    env
  )
}

function makeVerifier(env: Environment): SignedDataVerifier {
  // enableOnlineChecks=false: OCSP 온라인 폐기조회 생략(서버리스 지연/실패 방지).
  //   폐기는 거래의 revocationDate, 만료는 expiresDate로 호출 측에서 별도 확인.
  return new SignedDataVerifier(APPLE_ROOTS, false, env, APPLE_IAP_BUNDLE_ID, APP_APPLE_ID)
}

/** APIException 등에서 "거래를 찾을 수 없음"인지 추정 */
function isNotFound(e: any): boolean {
  const code = e?.apiError ?? e?.errorCode ?? e?.httpStatusCode ?? e?.status
  if (code === 4040010 || code === 4040005 || code === 404) return true
  return /not\s*found|TransactionId.*not/i.test(String(e?.message || ''))
}

export interface VerifiedTx {
  env: Environment
  tx: JWSTransactionDecodedPayload
}

/**
 * transactionId로 App Store Server API 조회 → JWS 검증 → 디코드.
 * 운영(Production) 먼저, "거래 없음"이면 Sandbox 재시도(Apple 권장: 심사관 결제는 Sandbox).
 */
export async function fetchAndVerifyTransaction(
  transactionId: string
): Promise<VerifiedTx> {
  let lastErr: any = null
  for (const env of [Environment.PRODUCTION, Environment.SANDBOX]) {
    try {
      const res = await makeClient(env).getTransactionInfo(transactionId)
      const signed = res.signedTransactionInfo
      if (!signed) throw new Error('no signedTransactionInfo in response')
      const tx = await makeVerifier(env).verifyAndDecodeTransaction(signed)
      return { env, tx }
    } catch (e) {
      lastErr = e
      // 운영에서 못 찾거나 기타 오류면 Sandbox로 넘어가 재시도
      if (env === Environment.PRODUCTION) continue
      throw e
    }
  }
  throw lastErr || new Error('transaction not found in production or sandbox')
}

export interface CurrentEntitlement {
  env: Environment
  latestTx?: JWSTransactionDecodedPayload
  renewalInfo?: JWSRenewalInfoDecodedPayload
  status?: number // Apple Status: 1 active, 2 expired, 3 billing retry, 4 grace, 5 revoked
}

/**
 * 구독의 "현재 유효 상태"를 조회한다(getAllSubscriptionStatuses).
 * Sandbox는 구독이 ~5분마다 자동 갱신돼, 앱이 넘긴 단일 거래의 expiresDate가 이미 과거일 수 있다.
 * 그래서 넘어온 거래로 상태를 조회해 **가장 최신(만료일 최대) 거래**를 돌려준다.
 * 운영 먼저 → 실패 시 Sandbox 폴백.
 */
export async function fetchCurrentEntitlement(
  transactionId: string
): Promise<CurrentEntitlement> {
  let lastErr: any = null
  for (const env of [Environment.PRODUCTION, Environment.SANDBOX]) {
    try {
      const res = await makeClient(env).getAllSubscriptionStatuses(transactionId)
      const verifier = makeVerifier(env)
      let best:
        | { tx: JWSTransactionDecodedPayload; renewal?: JWSRenewalInfoDecodedPayload; status?: number }
        | null = null
      for (const grp of res.data || []) {
        for (const lt of grp.lastTransactions || []) {
          if (!lt.signedTransactionInfo) continue
          const tx = await verifier.verifyAndDecodeTransaction(lt.signedTransactionInfo)
          const renewal = lt.signedRenewalInfo
            ? await verifier.verifyAndDecodeRenewalInfo(lt.signedRenewalInfo)
            : undefined
          const exp = typeof tx.expiresDate === 'number' ? tx.expiresDate : 0
          const bestExp =
            best && typeof best.tx.expiresDate === 'number' ? best.tx.expiresDate : -1
          if (!best || exp > bestExp) {
            best = { tx, renewal, status: typeof lt.status === 'number' ? lt.status : undefined }
          }
        }
      }
      return { env, latestTx: best?.tx, renewalInfo: best?.renewal, status: best?.status }
    } catch (e) {
      lastErr = e
      if (env === Environment.PRODUCTION) continue
      throw e
    }
  }
  throw lastErr || new Error('subscription status not found')
}

export interface VerifiedNotification {
  env: Environment
  payload: ResponseBodyV2DecodedPayload
  transaction?: JWSTransactionDecodedPayload
  renewalInfo?: JWSRenewalInfoDecodedPayload
}

/**
 * App Store Server Notifications V2 signedPayload 검증 + 디코드.
 * 운영 검증 시도 → 실패 시 Sandbox. (운영 알림 검증엔 APPLE_IAP_APP_APPLE_ID 필요)
 * data.signedTransactionInfo / signedRenewalInfo 도 같은 검증기로 디코드해서 함께 반환.
 */
export async function verifyAppleNotification(
  signedPayload: string
): Promise<VerifiedNotification> {
  let lastErr: any = null
  for (const env of [Environment.PRODUCTION, Environment.SANDBOX]) {
    try {
      const verifier = makeVerifier(env)
      const payload = await verifier.verifyAndDecodeNotification(signedPayload)
      let transaction: JWSTransactionDecodedPayload | undefined
      let renewalInfo: JWSRenewalInfoDecodedPayload | undefined
      const signedTx = payload.data?.signedTransactionInfo
      const signedRenewal = payload.data?.signedRenewalInfo
      if (signedTx) transaction = await verifier.verifyAndDecodeTransaction(signedTx)
      if (signedRenewal) renewalInfo = await verifier.verifyAndDecodeRenewalInfo(signedRenewal)
      return { env, payload, transaction, renewalInfo }
    } catch (e) {
      lastErr = e
    }
  }
  throw lastErr || new Error('notification verification failed')
}

export { Environment, isNotFound }
