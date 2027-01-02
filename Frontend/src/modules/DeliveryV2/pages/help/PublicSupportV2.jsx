import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Phone, Mail, MessageSquare, Clock, ShieldCheck } from 'lucide-react';
import { publicAPI } from '@food/api';

// Everything here is managed in admin > Pages & Social Media > Support (Delivery); empty fields are hidden.
export const PublicSupportV2 = () => {
  const navigate = useNavigate();
  const [page, setPage] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    publicAPI.getSupport('delivery')
      .then((res) => {
        if (!cancelled) setPage(res?.data?.data || {});
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => { cancelled = true };
  }, []);

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#121212] flex flex-col font-['Inter',sans-serif]">
      {/* Header */}
      <div className="px-4 py-4 flex items-center gap-4 bg-white dark:bg-[#1a1a1a] sticky top-0 z-50">
        <button onClick={() => navigate(-1)} className="p-1 -ml-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors">
          <ArrowLeft className="w-6 h-6 text-[#1A2642] dark:text-gray-200" strokeWidth={2.5} />
        </button>
        <div className="flex flex-col">
          <h1 className="text-[19px] font-bold text-[#1A2642] dark:text-white leading-tight">{page?.title || 'Help & Support'}</h1>
          <span className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide">{page?.subtitle}</span>
        </div>
      </div>

      <div className="flex-1 p-4 flex flex-col gap-4 max-w-lg w-full mx-auto pb-8">
        
        {!page && (
          <p className="text-center text-[14px] text-gray-500 dark:text-gray-400 py-10">
            {failed ? 'Could not load support details. Please try again later.' : 'Loading...'}
          </p>
        )}

        {/* Email Support Card */}
        {page?.email && (
        <a href={`mailto:${page.email}`} className="bg-white dark:bg-[#1a1a1a] rounded-[20px] p-6 flex flex-col items-center justify-center text-center shadow-sm hover:shadow-md transition-shadow">
          <div className="w-14 h-14 rounded-[18px] border-[1.5px] border-[#E53935] flex items-center justify-center mb-4">
            <Mail className="w-6 h-6 text-[#E53935]" strokeWidth={2} />
          </div>
          <h3 className="text-[13px] font-bold text-[#1A2642] dark:text-gray-200 tracking-wider mb-1.5 uppercase">{page.emailLabel}</h3>
          <p className="text-[15px] text-[#2c3e50] dark:text-gray-400 font-medium mb-3">{page.email}</p>
          <span className="text-[#E53935] text-[11px] font-bold tracking-wider uppercase">EMAIL SUPPORT</span>
        </a>
        )}

        {/* Phone Support Card */}
        {page?.phone && (
        <a href={`tel:${page.phone.replace(/[^0-9+]/g, '')}`} className="bg-white dark:bg-[#1a1a1a] rounded-[20px] p-6 flex flex-col items-center justify-center text-center shadow-sm hover:shadow-md transition-shadow">
          <div className="w-14 h-14 rounded-[18px] border-[1.5px] border-[#E53935] flex items-center justify-center mb-4">
            <Phone className="w-6 h-6 text-[#E53935]" strokeWidth={2} />
          </div>
          <h3 className="text-[13px] font-bold text-[#1A2642] dark:text-gray-200 tracking-wider mb-1.5 uppercase">{page.phoneLabel}</h3>
          <p className="text-[15px] text-[#2c3e50] dark:text-gray-400 font-medium mb-3">{page.phone}</p>
          <span className="text-[#E53935] text-[11px] font-bold tracking-wider uppercase">INSTANT CALL</span>
        </a>
        )}

        {/* FAQs */}
        {page?.faqs?.length > 0 && (
        <div className="mt-4">
          <h2 className="text-lg font-bold text-[#1A2642] dark:text-white mb-5 px-1">{page.faqTitle}</h2>
          <div className="space-y-6 px-1">
            {page.faqs.map((faq, index) => (
              <div key={index} className="flex gap-4">
                <MessageSquare className="w-5 h-5 text-[#E53935] shrink-0 mt-0.5" strokeWidth={2} />
                <div>
                  <h4 className="text-[15px] font-bold text-[#1A2642] dark:text-gray-200 mb-1.5">{faq.question}</h4>
                  <p className="text-[14px] text-gray-500 dark:text-gray-400 leading-relaxed">{faq.answer}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        )}

        {page?.content && (
          <div
            className="prose prose-sm dark:prose-invert max-w-none break-words mt-4 px-1"
            dangerouslySetInnerHTML={{ __html: page.content }}
          />
        )}

        {/* Business Hours */}
        {page?.hours && (
        <div className="mt-4 bg-white dark:bg-[#1a1a1a] rounded-[20px] p-5 flex gap-4 shadow-sm items-start">
          <Clock className="w-5 h-5 text-[#E53935] shrink-0 mt-0.5" strokeWidth={2} />
          <div>
            <h4 className="text-[12px] font-bold text-[#1A2642] dark:text-gray-200 uppercase tracking-wider mb-1.5">{page.hoursLabel}</h4>
            <p className="text-[14px] text-gray-500 dark:text-gray-400 leading-relaxed">{page.hours}</p>
          </div>
        </div>
        )}

        {page?.note && (
        <div className="bg-white dark:bg-[#1a1a1a] rounded-[20px] p-5 flex gap-4 shadow-sm items-start">
          <ShieldCheck className="w-5 h-5 text-[#E53935] shrink-0 mt-0.5" strokeWidth={2} />
          <div>
            <h4 className="text-[12px] font-bold text-[#1A2642] dark:text-gray-200 uppercase tracking-wider mb-1.5">{page.noteTitle}</h4>
            <p className="text-[14px] text-gray-500 dark:text-gray-400 leading-relaxed">{page.note}</p>
          </div>
        </div>
        )}

      </div>
    </div>
  );
};
