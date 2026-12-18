'use client'

import useIsMobile from '@/hooks/useIsMobile'
import { colorByExpireAt, req, xExcerptFromUrl } from '@/utils'
import { clsNms, enableUrl, go, nl2br } from 'mingutils'
import { useParams } from 'next/navigation'
import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import Swal from 'sweetalert2'
import ItemFooter from './ItemFooter'

export default function Item({ item, pre, setList }) {
  const userId = useParams().userId
  const divRef = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState<boolean>(false)
  const isMobile = useIsMobile()
  const imgWidth = isMobile ? 100 : 200
  const xExcerpt = item.url ? xExcerptFromUrl(item.url) : null
  const preview = xExcerpt
    ? {
        title: xExcerpt.title,
        desc: xExcerpt.description,
        image: xExcerpt.image,
        favicon: xExcerpt.favicon,
      }
    : item
  const faviconSrc =
    preview.favicon && preview.favicon !== 'not found' ? preview.favicon : ''
  const previewImage =
    preview.image && preview.image !== 'not found' ? preview.image : faviconSrc

  const deleteItem = async item => {
    const result = await Swal.fire({
      title: `Delete this text?`,
      html: `<span class="text-gray-400">${
        item.text.length > 200
          ? item.text.slice(0, 100) + ' ... ' + item.text.slice(-100)
          : item.text
      }</span>`,
      // icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Yes, delete it!',
    })

    if (result.isConfirmed) {
      setLoading(true)
      await req.delete('/api/delete', { _id: item._id })
      const list = await req.get('/api/list', { userId })
      setList(list)
      setLoading(false)
      toast.success('deleted')
    }
  }

  return (
    <div
      ref={divRef}
      className={clsNms('flex flex-col my-3 bg-gray-900', {
        'text-gray-700': loading,
        ...colorByExpireAt(item.expireAt, Date.now()),
      })}
      key={item._id}
    >
      {loading && (
        <div
          className="flex flex-row justify-center items-center animate-spin w-full text-white"
          style={{
            position: 'relative',
            top: (divRef.current?.clientHeight ?? 0) / 2,
            height: 0,
          }}
        >
          @@
        </div>
      )}
      {pre ? (
        <pre className="w-full py-3 px-3 break-all word-wrap overflow-auto">
          {item.text}
        </pre>
      ) : (
        <div
          className="w-full py-3 px-3 break-all word-wrap"
          dangerouslySetInnerHTML={{
            __html: go(item.text, str => enableUrl(str, '_blank'), nl2br),
          }}
        />
      )}
      {preview.title && (
        <div className="flex flex-row px-3 items-center gap-2">
          <div className="flex flex-col gap-1">
            <div className="flex flex-row gap-1 items-center">
              <div style={{ minWidth: 20 }}>
                {faviconSrc && <img src={faviconSrc} width={20} alt="image" />}
              </div>
              <a
                href={item.url}
                target="_blank"
                className="font-bold text-gray-100 cursor-pointer not-italic"
              >
                {preview.title}
              </a>
            </div>

            <div>
              {previewImage && (
                <img
                  src={previewImage}
                  style={{ float: 'right', maxWidth: imgWidth, marginLeft: 3 }}
                  alt={preview.title}
                />
              )}
              <a
                href={item.url}
                target="_blank"
                className="text-sm text-gray-400 cursor-pointer not-italic"
              >
                {preview.desc}
              </a>
            </div>
          </div>
        </div>
      )}

      <ItemFooter item={item} deleteItem={deleteItem} loading={loading} />
    </div>
  )
}
