"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, HStack, Modal, ModalBody, ModalCloseButton, ModalContent, ModalHeader, ModalOverlay, Text, useColorModeValue, VStack, Image } from '@chakra-ui/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useTranslation } from 'react-i18next';

interface ShareCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  excerpt: string;
  url: string;
}

async function ensureHtml2Canvas(): Promise<any> {
  try {
    const mod = await import('html2canvas');
    return mod.default || (mod as any);
  } catch {
    const src = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
    await new Promise<void>((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.async = true; s.onload = () => resolve(); s.onerror = () => reject();
      document.head.appendChild(s);
    });
    return (window as any).html2canvas;
  }
}

async function ensureQRCode(): Promise<any> {
  const g: any = (window as any);
  if (g.QRCode && typeof g.QRCode.toDataURL === 'function') return g.QRCode;
  const src = 'https://cdn.jsdelivr.net/npm/qrcode@1.5.3/build/qrcode.min.js';
  await new Promise<void>((resolve, reject) => {
    const el = document.createElement('script');
    el.src = src; el.async = true; el.onload = () => resolve(); el.onerror = () => reject();
    document.head.appendChild(el);
  });
  return (window as any).QRCode;
}

export default function ShareCardModal({ isOpen, onClose, title, excerpt, url }: ShareCardModalProps) {
  const { t } = useTranslation('innox/copilot');
  const cardRef = useRef<HTMLDivElement>(null);
  const qrImgRef = useRef<HTMLImageElement>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrReady, setQrReady] = useState<boolean>(false);
  const cardBg = useColorModeValue('white', 'gray.800');
  const border = useColorModeValue('gray.200', 'whiteAlpha.200');
  const sub = useColorModeValue('gray.600', 'gray.300');

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    (async () => {
      try {
        const qrcode = await ensureQRCode();
        const dataUrl = await qrcode.toDataURL(url, { margin: 1, width: 180 });
        if (!cancelled) setQrDataUrl(dataUrl);
      } catch {
        const api = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&format=png&data=${encodeURIComponent(url)}`;
        if (!cancelled) setQrDataUrl(api);
      }
    })();
    return () => { cancelled = true; };
  }, [url]);

  const waitImageLoaded = async () => {
    const img = qrImgRef.current as HTMLImageElement | null;
    if (!img) return;
    if (img.complete && img.naturalWidth > 0) return;
    await new Promise<void>((resolve) => {
      const done = () => resolve();
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    });
  };

  const onDownload = async () => {
    await waitImageLoaded();
    if (!cardRef.current) return;
    const html2canvas = await ensureHtml2Canvas();
    const canvas = await html2canvas(cardRef.current, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      allowTaint: true,
    });
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'share-card.png';
    a.click();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg" isCentered children={(
      <>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>{t('shareCardPreview', { defaultValue: '分享卡片预览' })}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4} align="stretch">
              <Box ref={cardRef} bg={cardBg} borderWidth="1px" borderColor={border} borderRadius="md" p={5}>
                <VStack align="stretch" spacing={3}>
                  <Text fontWeight="bold" fontSize="lg">{title || t('aiAnswer', { defaultValue: 'AI 回答' })}</Text>
                  <Box fontSize="sm" color={sub} className="sharecard-md">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        h1: ({ node, ...props }) => <Text as="h1" fontSize="lg" fontWeight="bold" my={2} {...props} />,
                        h2: ({ node, ...props }) => <Text as="h2" fontSize="md" fontWeight="bold" my={2} {...props} />,
                        h3: ({ node, ...props }) => <Text as="h3" fontSize="md" fontWeight="semibold" my={2} {...props} />,
                        p: ({ node, ...props }) => <Text as="p" my={1} lineHeight={1.7} {...props} />,
                        table: ({ node, ...props }) => (
                          <Box as="table" sx={{ borderCollapse: 'collapse' }} w="full" my={2} {...props} />
                        ),
                        th: ({ node, ...props }) => (
                          <Box as="th" borderWidth="1px" borderColor={border} px={2} py={1} textAlign="left" fontWeight="bold" {...props} />
                        ),
                        td: ({ node, ...props }) => (
                          <Box as="td" borderWidth="1px" borderColor={border} px={2} py={1} {...props} />
                        ),
                        ul: ({ node, ...props }) => <Box as="ul" pl={4} my={1} {...props} />,
                        ol: ({ node, ...props }) => <Box as="ol" pl={4} my={1} {...props} />,
                        li: ({ node, ...props }) => <Box as="li" my={0.5} {...props} />, 
                      }}
                    >
                      {excerpt || ''}
                    </ReactMarkdown>
                  </Box>
                  <HStack justify="space-between" align="center" mt={2}>
                    <VStack align="start" spacing={1}>
                      <Text fontSize="xs" color={sub}>{t('scanQrToView', { defaultValue: '扫描二维码查看详情' })}</Text>
                      <Text fontSize="xs" color={sub}>{url}</Text>
                    </VStack>
                    {qrDataUrl ? (
                      <Image ref={qrImgRef} src={qrDataUrl} alt="qrcode" boxSize="120px" borderRadius="md" borderWidth="1px" borderColor={border} crossOrigin="anonymous" onLoad={() => setQrReady(true)} />
                    ) : (
                      <Box boxSize="120px" borderWidth="1px" borderColor={border} borderRadius="md" />
                    )}
                  </HStack>
                </VStack>
              </Box>
              <HStack justify="flex-end">
                <Button onClick={onDownload} colorScheme="brand">{t('downloadPng', { defaultValue: '下载PNG' })}</Button>
              </HStack>
            </VStack>
          </ModalBody>
        </ModalContent>
      </>
    )} />
  );
} 