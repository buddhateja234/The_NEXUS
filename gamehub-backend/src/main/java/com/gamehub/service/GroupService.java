package com.gamehub.service;

import com.gamehub.dto.*;
import com.gamehub.model.Group;
import com.gamehub.model.User;
import com.gamehub.repository.GroupRepository;
import com.gamehub.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class GroupService {
    
    @Autowired
    private GroupRepository groupRepository;
    
    @Autowired
    private UserRepository userRepository;
    
    // Create a new group
    public GroupDTO createGroup(String userId, CreateGroupRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));
        
        // Generate unique group code
        String groupCode = generateGroupCode();
        
        Group group = new Group();
        group.setGroupCode(groupCode);
        group.setName(request.getName());
        group.setDescription(request.getDescription());
        group.setCreatedBy(userId);
        group.setCreatedAt(LocalDateTime.now());
        group.setIsPrivate(request.getIsPrivate() != null ? request.getIsPrivate() : false);
        
        // Add creator as member and admin
        group.getMemberIds().add(userId);
        group.getAdminIds().add(userId);
        
        Group savedGroup = groupRepository.save(group);
        
        // Update user's groups
        user.getGroupIds().add(savedGroup.getId());
        user.setCurrentGroupId(savedGroup.getId());
        userRepository.save(user);
        
        return convertToDTO(savedGroup, userId);
    }
    
    // Join a group
    public GroupDTO joinGroup(String userId, JoinGroupRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));
        
        Group group = groupRepository.findByGroupCode(request.getGroupCode())
                .orElseThrow(() -> new RuntimeException("Group not found"));
        
        if (group.getMemberIds().contains(userId)) {
            throw new RuntimeException("Already a member of this group");
        }
        
        if (group.getMemberIds().size() >= group.getMaxMembers()) {
            throw new RuntimeException("Group is full");
        }
        
        // Add user to group
        group.getMemberIds().add(userId);
        groupRepository.save(group);
        
        // Update user's groups
        user.getGroupIds().add(group.getId());
        user.setCurrentGroupId(group.getId());
        userRepository.save(user);
        
        return convertToDTO(group, userId);
    }
    
    // Get user's groups
    public List<GroupDTO> getUserGroups(String userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));
        
        return user.getGroupIds().stream()
                .map(groupId -> groupRepository.findById(groupId).orElse(null))
                .filter(Objects::nonNull)
                .map(group -> convertToDTO(group, userId))
                .collect(Collectors.toList());
    }
    
    // Get current group details
    public GroupDTO getCurrentGroup(String userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));
        
        if (user.getCurrentGroupId() == null) {
            throw new RuntimeException("No current group selected");
        }
        
        Group group = groupRepository.findById(user.getCurrentGroupId())
                .orElseThrow(() -> new RuntimeException("Group not found"));
        
        return convertToDTO(group, userId);
    }
    
    // Get group members
    public List<GroupMemberDTO> getGroupMembers(String groupId, String userId) {
        Group group = groupRepository.findById(groupId)
                .orElseThrow(() -> new RuntimeException("Group not found"));
        
        if (!group.getMemberIds().contains(userId)) {
            throw new RuntimeException("Not a member of this group");
        }
        
        return group.getMemberIds().stream()
                .map(memberId -> userRepository.findById(memberId).orElse(null))
                .filter(Objects::nonNull)
                .map(member -> {
                    GroupMemberDTO dto = new GroupMemberDTO();
                    dto.setUserId(member.getId());
                    dto.setUsername(member.getUsername());
                    dto.setAvatarUrl(member.getAvatarUrl());
                    dto.setHighScore(member.getHighScore());
                    dto.setGamesPlayed(member.getGamesPlayed());
                    dto.setIsAdmin(group.getAdminIds().contains(member.getId()));
                    return dto;
                })
                .collect(Collectors.toList());
    }
    
    // Get group leaderboard
    public List<LeaderboardEntryDTO> getGroupLeaderboard(String groupId, String userId) {
        Group group = groupRepository.findById(groupId)
                .orElseThrow(() -> new RuntimeException("Group not found"));
        
        if (!group.getMemberIds().contains(userId)) {
            throw new RuntimeException("Not a member of this group");
        }
        
        List<LeaderboardEntryDTO> leaderboard = group.getMemberIds().stream()
                .map(memberId -> userRepository.findById(memberId).orElse(null))
                .filter(Objects::nonNull)
                .sorted((u1, u2) -> u2.getHighScore().compareTo(u1.getHighScore()))
                .map(member -> {
                    LeaderboardEntryDTO dto = new LeaderboardEntryDTO();
                    dto.setUserId(member.getId());
                    dto.setUsername(member.getUsername());
                    dto.setAvatarUrl(member.getAvatarUrl());
                    dto.setScore(member.getHighScore());
                    dto.setGamesPlayed(member.getGamesPlayed());
                    return dto;
                })
                .collect(Collectors.toList());
        
        // Add rank
        for (int i = 0; i < leaderboard.size(); i++) {
            leaderboard.get(i).setRank(i + 1);
        }
        
        return leaderboard;
    }
    
    // Switch current group
    public void switchGroup(String userId, String groupId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));
        
        if (!user.getGroupIds().contains(groupId)) {
            throw new RuntimeException("Not a member of this group");
        }
        
        user.setCurrentGroupId(groupId);
        userRepository.save(user);
    }
    
    // Helper methods
    private String generateGroupCode() {
        String chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        Random random = new Random();
        String code;
        
        do {
            code = random.ints(8, 0, chars.length())
                    .mapToObj(i -> String.valueOf(chars.charAt(i)))
                    .collect(Collectors.joining());
        } while (groupRepository.existsByGroupCode(code));
        
        return code;
    }
    
    private GroupDTO convertToDTO(Group group, String userId) {
        GroupDTO dto = new GroupDTO();
        dto.setId(group.getId());
        dto.setGroupCode(group.getGroupCode());
        dto.setName(group.getName());
        dto.setDescription(group.getDescription());
        dto.setMemberCount(group.getMemberIds().size());
        dto.setIsAdmin(group.getAdminIds().contains(userId));
        dto.setIsMember(group.getMemberIds().contains(userId));
        dto.setTheme(group.getTheme());
        return dto;
    }
}
