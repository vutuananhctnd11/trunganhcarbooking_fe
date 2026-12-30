import { apiClient } from './apiClient';

/**
 * Service tải hình ảnh lên Cloudinary (Upload APIs - 8. Upload APIs)
 * Hỗ trợ tải ảnh đại diện tài xế, hình ảnh banner... lên Cloudinary.
 * Trả về đường dẫn ảnh HTTPS trực tiếp để gán vào avatarUrl hoặc banner image.
 */
export class UploadService {
    /**
     * Tải tệp hình ảnh lên Cloudinary
     * @param {File|Blob} file Tệp hình ảnh cần tải lên (jpg, png, webp, gif... tối đa 10MB)
     * @param {string} folder Thư mục phân loại lưu trữ (vd: 'drivers', 'banners', 'promotions', 'general')
     * @returns {Promise<{ url: string, publicId: string, format: string, width: number, height: number, bytes: number, originalFilename: string }>}
     */
    async uploadImage(file, folder = 'general', options) {
        if (!file) {
            throw new Error('Vui lòng chọn tệp hình ảnh để tải lên');
        }

        const formData = new FormData();
        formData.append('file', file);

        const res = await apiClient.upload('/uploads', formData, { folder }, options);
        const data = res?.data || res;
        if (!data || !data.url) {
            throw new Error(res?.message || 'Không thể tải ảnh lên máy chủ Cloudinary');
        }
        return data;
    }

    /**
     * Tải tệp hình ảnh qua endpoint phụ /uploads/image
     * @param {File|Blob} file 
     * @param {string} folder 
     */
    async uploadImageSpecific(file, folder = 'general') {
        const formData = new FormData();
        formData.append('file', file);

        const res = await apiClient.upload('/uploads/image', formData, { folder });
        return res?.data || res;
    }

    /**
     * Xóa hình ảnh trên Cloudinary theo publicId
     * @param {string} publicId Mã publicId của ảnh trên Cloudinary
     */
    async deleteImage(publicId) {
        if (!publicId) return;
        return apiClient.delete(`/uploads?publicId=${encodeURIComponent(publicId)}`);
    }
}

export const uploadService = new UploadService();
