import React, { useState, useCallback, useRef } from 'react';
import { Upload, Eye, Download, DownloadCloud, FileText, X, Loader2, AlertCircle } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import { loadPDF, splitPDF, downloadSinglePage, downloadAllPagesAsZip, PageData } from '@/utils/pdfUtils';

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [pdf, setPdf] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pages, setPages] = useState<PageData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedPage, setSelectedPage] = useState<number | null>(null);
  const [previewCanvas, setPreviewCanvas] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    if (!selectedFile.type.includes('application/pdf')) {
      setError('请上传PDF格式的文件');
      return;
    }

    setFile(selectedFile);
    setError('');
    setPages([]);
    setSelectedPage(null);
    setPreviewCanvas('');
  }, []);

  const handleUpload = useCallback(async () => {
    if (!file) {
      setError('请先选择一个PDF文件');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const pdfDoc = await loadPDF(file);
      setPdf(pdfDoc);
      const pageData = await splitPDF(pdfDoc);
      setPages(pageData);
    } catch (err) {
      setError('处理PDF文件时发生错误，请确保文件未损坏');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [file]);

  const handlePreview = useCallback(async (pageNumber: number) => {
    if (!pdf) return;

    setLoading(true);
    try {
      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 0.5 });
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');

      if (!context) return;

      canvas.width = viewport.width;
      canvas.height = viewport.height;

      await page.render({
        canvasContext: context,
        viewport,
      }).promise;

      setPreviewCanvas(canvas.toDataURL('image/png'));
      setSelectedPage(pageNumber);
    } catch (err) {
      console.error('预览失败:', err);
    } finally {
      setLoading(false);
    }
  }, [pdf]);

  const handleDownloadSingle = useCallback(async (pageNumber: number, name: string) => {
    if (!pdf) return;

    setLoading(true);
    try {
      await downloadSinglePage(pdf, pageNumber, name);
    } catch (err) {
      setError('下载失败');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [pdf]);

  const handleDownloadAll = useCallback(async () => {
    if (!pdf || pages.length === 0) return;

    setLoading(true);
    try {
      await downloadAllPagesAsZip(pdf, pages);
    } catch (err) {
      setError('打包下载失败');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [pdf, pages]);

  const handleClear = useCallback(() => {
    setFile(null);
    setPdf(null);
    setPages([]);
    setError('');
    setSelectedPage(null);
    setPreviewCanvas('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-full mb-4">
            <FileText className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900">PDF文件拆分工具</h1>
          <p className="mt-2 text-gray-600">上传PDF文件，按页面拆分并提取评估对象名称命名</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-6 mb-6">
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <label className="flex-1 flex flex-col items-center justify-center w-full sm:w-64 h-32 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:border-blue-500 hover:bg-blue-50 transition-colors">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />
              <Upload className="w-8 h-8 text-gray-400 mb-2" />
              <span className="text-sm text-gray-500">点击或拖拽上传PDF</span>
            </label>

            {file && (
              <div className="flex items-center gap-2 px-4 py-2 bg-gray-100 rounded-lg">
                <FileText className="w-5 h-5 text-blue-600" />
                <span className="text-sm font-medium text-gray-700 truncate max-w-xs">
                  {file.name}
                </span>
                <button
                  onClick={handleClear}
                  className="p-1 hover:bg-gray-200 rounded transition-colors"
                >
                  <X className="w-4 h-4 text-gray-500" />
                </button>
              </div>
            )}

            <button
              onClick={handleUpload}
              disabled={loading || !file}
              className="px-6 py-3 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>处理中...</span>
                </>
              ) : (
                <>
                  <Upload className="w-5 h-5" />
                  <span>开始拆分</span>
                </>
              )}
            </button>
          </div>

          {error && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-500" />
              <span className="text-red-600">{error}</span>
            </div>
          )}
        </div>

        {pages.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <div className="bg-white rounded-2xl shadow-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-semibold text-gray-900">拆分结果</h2>
                  <button
                    onClick={handleDownloadAll}
                    disabled={loading}
                    className="px-4 py-2 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                  >
                    <DownloadCloud className="w-4 h-4" />
                    <span>打包下载全部</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {pages.map((page) => (
                    <div
                      key={page.pageNumber}
                      className={`flex items-center justify-between p-4 rounded-xl border-2 transition-all ${
                        selectedPage === page.pageNumber
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-100 hover:border-gray-200'
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                          <span className="text-blue-600 font-bold">{page.pageNumber}</span>
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{page.name}</p>
                          <p className="text-sm text-gray-500">第 {page.pageNumber} 页</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handlePreview(page.pageNumber)}
                          disabled={loading}
                          className="p-2 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors"
                          title="预览"
                        >
                          <Eye className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => handleDownloadSingle(page.pageNumber, page.name)}
                          disabled={loading}
                          className="p-2 text-green-600 hover:bg-green-100 rounded-lg transition-colors"
                          title="下载"
                        >
                          <Download className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-1">
              <div className="bg-white rounded-2xl shadow-xl p-6 sticky top-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">预览</h2>
                {previewCanvas ? (
                  <div className="space-y-4">
                    <div className="bg-gray-100 rounded-xl overflow-hidden">
                      <img
                        src={previewCanvas}
                        alt={`第 ${selectedPage} 页预览`}
                        className="w-full h-auto"
                      />
                    </div>
                    <div className="text-center">
                      <p className="text-gray-600">第 {selectedPage} 页</p>
                      <p className="text-sm text-gray-500">
                        文件名: {pages.find((p) => p.pageNumber === selectedPage)?.name}.png
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-64 bg-gray-50 rounded-xl">
                    <Eye className="w-12 h-12 text-gray-300 mb-3" />
                    <p className="text-gray-400 text-center">点击左侧页面的预览按钮查看内容</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {file && pages.length === 0 && !loading && !error && (
          <div className="bg-white rounded-2xl shadow-xl p-8 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-gray-100 rounded-full mb-4">
              <FileText className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">已选择文件</h3>
            <p className="text-gray-600">点击「开始拆分」按钮处理您的PDF文件</p>
          </div>
        )}

        {!file && (
          <div className="bg-white rounded-2xl shadow-xl p-8 text-center">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-blue-100 to-purple-100 rounded-full mb-4">
              <Upload className="w-10 h-10 text-blue-600" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">上传您的PDF文件</h3>
            <p className="text-gray-600 max-w-md mx-auto">
              支持将多页PDF文件按页拆分，自动从每页提取「评估对象」后的名称作为文件名，并支持单页下载和打包下载
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
