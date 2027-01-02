import { useState, useEffect, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import { ArrowLeft, ArrowRight, Timer, RefreshCw, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { restaurantAPI } from "@food/api"
import RestaurantAuthLayout from "@food/components/restaurant/RestaurantAuthLayout"
import {
  setAuthData as setRestaurantAuthData,
  setRestaurantPendingPhone,
} from "@food/utils/auth"
import { checkOnboardingStatus, isRestaurantOnboardingComplete } from "@food/utils/onboardingUtils"

export default function RestaurantOTP() {
  const navigate = useNavigate()
  const [otp, setOtp] = useState(["", "", "", "", "", ""])
  const [isLoading, setIsLoading] = useState(false)
  const [resendTimer, setResendTimer] = useState(0)
  const [authData, setAuthData] = useState(null)
  const [contactInfo, setContactInfo] = useState("")
  const inputRefs = useRef([])
  const hasSubmittedRef = useRef(false)

  useEffect(() => {
    const stored = sessionStorage.getItem("restaurantAuthData")
    if (stored) {
      const data = JSON.parse(stored)
      setAuthData(data)

      if (data.method === "email" && data.email) {
        setContactInfo(data.email)
      } else if (data.phone) {
        const phoneMatch = data.phone?.match(/(\+\d+)\s*(.+)/)
        if (phoneMatch) {
          const formattedPhone = `${phoneMatch[1]} ${phoneMatch[2].replace(/\D/g, "")}`
          setContactInfo(formattedPhone)
        } else {
          setContactInfo(data.phone || "")
        }
      }
    } else {
      navigate("/food/restaurant/login")
      return
    }

    setResendTimer(60)
    const timer = setInterval(() => {
      setResendTimer((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [navigate])

  useEffect(() => {
    // iOS Safari keyboard float fix
    const handleFocus = () => {
      if (typeof window !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream) {
        setTimeout(() => {
          window.scrollTo(0, 0);
        }, 50);
      }
    };
    const inputs = document.querySelectorAll('input[type="tel"], input[type="text"]');
    inputs.forEach(input => input.addEventListener('focus', handleFocus));
    
    if (inputRefs.current[0]) {
      inputRefs.current[0].focus()
    }
    
    return () => {
      inputs.forEach(input => input.removeEventListener('focus', handleFocus));
    };
  }, [authData]) // inputs only render once authData is loaded

  const handleChange = (index, value) => {
    if (value && !/^\d$/.test(value)) return

    const newOtp = [...otp]
    newOtp[index] = value
    setOtp(newOtp)

    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }

    if (newOtp.every((digit) => digit !== "")) {
      if (!hasSubmittedRef.current) {
        hasSubmittedRef.current = true
        handleVerify(newOtp.join(""))
      }
    }
  }

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace") {
      if (!otp[index] && index > 0) {
        inputRefs.current[index - 1]?.focus()
        const newOtp = [...otp]
        newOtp[index - 1] = ""
        setOtp(newOtp)
      }
    }
  }

  const handleVerify = async (otpValue = null) => {
    const code = otpValue || otp.join("")

    if (code.length !== 6) {
      toast.error("Please enter the complete 6-digit code")
      hasSubmittedRef.current = false
      return
    }

    setIsLoading(true)

    try {
      if (!authData) throw new Error("Session expired. Please login again.")

      const phone = authData.method === "phone" ? authData.phone : null
      const email = authData.method === "email" ? authData.email : null
      const purpose = authData.isSignUp ? "register" : "login"

      let fcmToken = null;
      let platform = "web";
      try {
        if (typeof window !== "undefined") {
          if (window.flutter_inappwebview) {
            platform = "mobile";
            const handlerNames = ["getFcmToken", "getFCMToken", "getPushToken", "getFirebaseToken"];
            for (const handlerName of handlerNames) {
              try {
                const t = await window.flutter_inappwebview.callHandler(handlerName, { module: "restaurant" });
                if (t && typeof t === "string" && t.length > 20) {
                  fcmToken = t.trim();
                  break;
                }
              } catch (e) { }
            }
          } else {
            fcmToken = localStorage.getItem("fcm_web_registered_token_restaurant") || null;
          }
        }
      } catch (e) {
        console.warn("Failed to get FCM token during login", e);
      }

      const response = await restaurantAPI.verifyOTP(phone, code, purpose, null, email, fcmToken, platform)
      const data = response?.data?.data || response?.data

      if (data?.needsRegistration) {
        setRestaurantPendingPhone(data.phone || phone)
        sessionStorage.removeItem("restaurantAuthData")
        navigate("/food/restaurant/onboarding", { replace: true })
        return
      }

      if (data?.pendingApproval) {
        const pendingPhone = data.phone || phone
        setRestaurantPendingPhone(pendingPhone)
        sessionStorage.removeItem("restaurantAuthData")
        navigate("/food/restaurant/pending-verification", {
          replace: true,
          state: {
            phone: pendingPhone,
            isRejected: data.isRejected,
            rejectionReason: data.rejectionReason
          },
        })
        return
      }

      const accessToken = data?.accessToken
      const restaurant = data?.user ?? data?.restaurant

      if (accessToken && restaurant) {
        setRestaurantAuthData("restaurant", accessToken, restaurant, data?.refreshToken)
        window.dispatchEvent(new Event("restaurantAuthChanged"))
        sessionStorage.removeItem("restaurantAuthData")
        toast.success("Verification successful!")

        setTimeout(async () => {
          if (authData?.isSignUp) {
            navigate("/food/restaurant/onboarding", { replace: true })
          } else {
            const onboardingComplete = isRestaurantOnboardingComplete(restaurant)
            if (!onboardingComplete) {
              const incompleteStep = await checkOnboardingStatus()
              if (incompleteStep) {
                navigate(`/food/restaurant/onboarding?step=${incompleteStep}`, { replace: true })
                return
              }
            }
            navigate("/food/restaurant", { replace: true })
          }
        }, 800)
      }
    } catch (err) {
      const message = err?.response?.data?.message || "Invalid OTP. Please try again."

      if (/pending approval/i.test(message)) {
        const pendingPhone = authData?.phone || authData?.email || contactInfo
        setRestaurantPendingPhone(pendingPhone)
        navigate("/food/restaurant/pending-verification", {
          replace: true,
          state: { phone: pendingPhone || "" },
        })
        return
      }

      toast.error(message)
      setOtp(["", "", "", "", "", ""])
      hasSubmittedRef.current = false
      inputRefs.current[0]?.focus()
    } finally {
      setIsLoading(false)
    }
  }

  const handleResend = async () => {
    if (resendTimer > 0) return
    setIsLoading(true)
    try {
      const purpose = authData.isSignUp ? "register" : "login"
      await restaurantAPI.sendOTP(authData.phone, purpose, authData.email)
      toast.success("New code sent!")
      setResendTimer(60)
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to resend code")
    } finally {
      setIsLoading(false)
    }
  }

  const isOtpComplete = otp.every((digit) => digit !== "")

  if (!authData) return null

  return (
    <RestaurantAuthLayout>
      <div className="relative z-20 px-5 sm:px-6 mt-4 lg:w-full lg:max-w-[500px]">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="w-full bg-white/95 backdrop-blur-md rounded-[2.5rem] sm:rounded-[44px] shadow-[0_15px_45px_rgba(0,0,0,0.06)] border border-white p-6 sm:p-8"
        >
          <div className="text-center mb-6">
            <h1 className="text-3xl sm:text-[34px] font-black text-[#111827] tracking-tight font-['Outfit']">
              Verify <span className="text-[#D3122A]">OTP</span>
            </h1>
            <p className="text-[14px] sm:text-[15px] text-[#64748b] font-medium leading-relaxed mt-2">
              We've sent a 6-digit code to <br />
              <span className="text-[#111827] font-bold">{contactInfo}</span>
            </p>
            <button
              type="button"
              onClick={() => navigate("/food/restaurant/login")}
              className="mt-2 inline-flex items-center gap-1 text-[13px] font-bold text-[#D3122A] hover:text-[#B00A25] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {authData.method === "email" ? "Change email" : "Change number"}
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleVerify()
            }}
          >
            <div className="grid grid-cols-6 gap-2 sm:gap-3">
              {otp.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => (inputRefs.current[index] = el)}
                  type="tel"
                  inputMode="numeric"
                  autoComplete={index === 0 ? "one-time-code" : "off"}
                  aria-label={`OTP digit ${index + 1}`}
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  className="w-full min-w-0 h-13 sm:h-14 bg-white text-center text-xl sm:text-2xl font-bold text-[#111827] border border-gray-200 rounded-2xl outline-none transition-all focus:border-[#D3122A]/70 focus:ring-2 focus:ring-[#D3122A]/10"
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={isLoading || !isOtpComplete}
              className="w-full py-4 rounded-full font-bold text-white text-[17px] tracking-wide bg-gradient-to-r from-[#C80F2E] via-[#D3122A] to-[#B00A25] hover:brightness-105 active:scale-[0.98] shadow-[0_12px_28px_rgba(211,18,42,0.36)] disabled:opacity-50 disabled:shadow-none transition-all flex items-center justify-center gap-2 mt-6 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Please wait...</span>
                </>
              ) : (
                <>
                  <span>Verify & Continue</span>
                  <ArrowRight className="w-5 h-5 stroke-[2.8]" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 text-center text-[13px] font-medium text-[#64748b]">
            {resendTimer > 0 ? (
              <p className="flex items-center justify-center gap-1.5">
                <Timer className="w-4 h-4 text-[#D3122A]" />
                <span>
                  Resend code in <span className="font-bold text-[#D3122A]">{resendTimer}s</span>
                </span>
              </p>
            ) : (
              <button
                type="button"
                onClick={handleResend}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 font-bold text-[#D3122A] hover:text-[#B00A25] hover:underline disabled:opacity-50"
              >
                <RefreshCw className="w-4 h-4" />
                Resend OTP
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </RestaurantAuthLayout>
  )
}
